import { useEffect, useState } from "react";
import { getStudents } from "../../api";
import { academicApi as api } from "../../api/schoolApi";
import { errorMessage } from "../../api/http";
import { termDateRange } from "../../termDates";
import {
  Alert,
  Badge,
  Card,
  Empty,
  Field,
  useAction,
  useLoad,
} from "../../components/ui";

function Years({ year, setYear }) {
  const { data, error, reload } = useLoad(api.years);
  const [f, setF] = useState({ name: "", startDate: "", endDate: "" });
  const act = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (!year && data?.length) {
      setYear(data.find((item) => item.status === "ACTIVE") || data[0]);
    }
  }, [data, setYear, year]);

  // Try normally; if the server says an override is possible, ask for a reason and retry.
  const withOverride = (fn) =>
    act.run(async () => {
      try {
        await fn({});
      } catch (e) {
        const msg = errorMessage(e);
        if (!msg.includes("override")) throw e;
        const reason = window.prompt(`${msg}\n\nEnter a reason to override:`);
        if (!reason) return;
        await fn({ override: true, reason });
      }
      await reload();
    });

  return (
    <Card title="Academic years">
      <Alert>{error || act.error}</Alert>
      <div className="row">
        <Field label="Name (e.g. 2027)"><input value={f.name} onChange={set("name")} /></Field>
        <Field label="Starts"><input type="date" value={f.startDate} onChange={set("startDate")} /></Field>
        <Field label="Ends"><input type="date" value={f.endDate} onChange={set("endDate")} /></Field>
        <button disabled={act.busy || !f.name || !f.startDate || !f.endDate}
          onClick={() => act.run(async () => { await api.createYear(f); setF({ name: "", startDate: "", endDate: "" }); await reload(); })}>
          Create year
        </button>
      </div>
      {data?.length === 0 && <Empty>No academic years yet.</Empty>}
      <table>
        <tbody>
          {data?.map((y) => (
            <tr key={y.id}>
              <td><input type="radio" checked={year?.id === y.id} onChange={() => setYear(y)} /></td>
              <td>{y.name}</td><td>{y.startDate} → {y.endDate}</td>
              <td><Badge value={y.status} /></td>
              <td>
                {y.status === "PLANNED" && (
                  <>
                    <span className="muted">Starts by itself on {y.startDate}. </span>
                    <button className="secondary" disabled={act.busy}
                      onClick={() => withOverride((b) => api.activateYear(y.id, b))}>Activate now</button>
                  </>
                )}
                {y.status === "ACTIVE" && (
                  <button className="danger" disabled={act.busy}
                    onClick={() => withOverride((b) => api.closeYear(y.id, b))}>Close year</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted">Select a year (radio) to manage its terms and classes below.</p>
    </Card>
  );
}

function formatTermDates(term) {
  const { startDate, endDate } = termDateRange(term);
  if (!startDate || !endDate) return "Dates unavailable";

  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "Dates unavailable";

  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const startOptions = {
    day: "numeric",
    month: "long",
    ...(!sameYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  };
  const endOptions = { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" };

  const format = (date, options) => new Intl.DateTimeFormat("en-KE", options).format(date);
  return `${format(start, startOptions)} – ${format(end, endOptions)}`;
}

function termProgress(term) {
  const { startDate, endDate } = termDateRange(term);
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!startDate || !endDate || Number.isNaN(start) || Number.isNaN(end) || start > end) {
    return { status: "unavailable", progress: 0 };
  }

  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  if (today < start) return { status: "upcoming", progress: 0 };
  if (today > end) return { status: "completed", progress: 100 };

  const duration = end - start + 86400000;
  const elapsed = today - start + 86400000;
  return { status: "active", progress: Math.round((elapsed / duration) * 100) };
}

function AcademicCalendar({ year, terms, loading }) {
  const orderedTerms = [...terms].sort((a, b) => a.termNumber - b.termNumber);

  return (
    <section className="academic-calendar" aria-labelledby="academic-calendar-title">
      <header className="academic-calendar-header">
        <h3 id="academic-calendar-title">Academic year {year.name}</h3>
        <Badge value={year.status} />
      </header>
      {loading ? (
        <Empty>Loading term dates…</Empty>
      ) : orderedTerms.length === 0 ? (
        <Empty>No terms have been added to this academic year yet.</Empty>
      ) : (
        <div className="academic-calendar-terms">
          {orderedTerms.map((term) => {
            const { status, progress } = termProgress(term);
            const statusLabels = {
              completed: "Completed",
              active: "Active",
              upcoming: "Upcoming",
              unavailable: "Dates unavailable",
            };
            return (
              <article className="academic-calendar-term" key={term.id}>
                <div className="academic-calendar-term-header">
                  <h4>{term.name}</h4>
                  <span className={`academic-calendar-status ${status}`}>
                    {statusLabels[status]}
                  </span>
                </div>
                <p className="academic-calendar-dates">{formatTermDates(term)}</p>
                <div
                  className="academic-calendar-progress"
                  role="progressbar"
                  aria-label={`${term.name} progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progress}
                >
                  <div
                    className={`academic-calendar-progress-fill ${status}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Terms({ year }) {
  const { data, error, loading, reload } = useLoad(
    () => (year?.id ? api.terms(year.id) : Promise.resolve([])),
    [year?.id]
  );
  const [f, setF] = useState({ name: "", startDate: "", endDate: "" });
  const act = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  if (!year) return null;

  const nextNo = (data?.length ? Math.max(...data.map((t) => t.termNumber)) : 0) + 1;

  const move = (t, override) => {
    let body = {};
    if (override) {
      const reason = window.prompt(
        `Moving "${t.name}" to ${t.next} before its conditions are met:\n- ${t.warnings.join("\n- ")}\n\nEnter a reason:`
      );
      if (!reason) return;
      body = { override: true, reason };
    }
    return act.run(async () => { await api.advanceTerm(t.id, body); await reload(); });
  };

  return (
    <>
      <AcademicCalendar year={year} terms={data || []} loading={loading} />
      <Card title="Terms">
        <Alert>{error || act.error}</Alert>
        <div className="row">
          <Field label="No."><input value={nextNo} readOnly style={{ width: 70 }} /></Field>
          <Field label="Name"><input value={f.name} onChange={set("name")} placeholder={`Term ${nextNo}`} /></Field>
          <Field label="Starts"><input type="date" value={f.startDate} onChange={set("startDate")} /></Field>
          <Field label="Ends"><input type="date" value={f.endDate} onChange={set("endDate")} /></Field>
          <button disabled={act.busy || !f.name || !f.startDate || !f.endDate}
            onClick={() => act.run(async () => {
              await api.addTerm(year.id, f);
              setF({ name: "", startDate: "", endDate: "" });
              await reload();
            })}>
            Add term
          </button>
        </div>
        <table>
          <tbody>
            {data?.map((t) => (
              <tr key={t.id}>
                <td>{t.termNumber}</td>
                <td>{t.name}</td>
                <td>{t.startDate} → {t.endDate}</td>
                <td><Badge value={t.status} /></td>
                <td>
                  {t.next && (t.ready ? (
                    <button disabled={act.busy} onClick={() => move(t, false)}>Move to {t.next}</button>
                  ) : t.blockers.length > 0 ? (
                    <span className="muted">Not yet: {t.blockers.join("; ")}</span>
                  ) : (
                    <>
                      <span className="muted">{t.warnings.join("; ")}{t.automatic ? " · moves automatically" : ""} </span>
                      <button className="secondary" disabled={act.busy} onClick={() => move(t, true)}>Override…</button>
                    </>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}

function Grades() {
  const { data, error, reload } = useLoad(api.gradeLevels);
  const [f, setF] = useState({ name: "", orderIndex: "", nextGradeLevelId: "" });
  const act = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Card title="Grade levels">
      <Alert>{error || act.error}</Alert>
      <div className="row">
        <Field label="Name (e.g. Grade 6)">
          <input value={f.name} onChange={set("name")} />
        </Field>
        <Field label="Order">
          <input
            type="number"
            value={f.orderIndex}
            onChange={set("orderIndex")}
            style={{ width: 80 }}
          />
        </Field>
        <Field label="Next grade (blank = final grade)">
          <select value={f.nextGradeLevelId} onChange={set("nextGradeLevelId")}>
            <option value="">— none (final) —</option>
            {data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <button
          disabled={act.busy || !f.name}
          onClick={() =>
            act.run(async () => {
              await api.createGradeLevel({
                name: f.name,
                orderIndex: Number(f.orderIndex || 0),
                nextGradeLevelId: f.nextGradeLevelId ? Number(f.nextGradeLevelId) : null,
              });
              setF({ name: "", orderIndex: "", nextGradeLevelId: "" });
              await reload();
            })
          }
        >
          Add grade
        </button>
      </div>
      <p className="muted">
        Create the highest grade first, then point each lower grade at the one above it.
      </p>
      <table>
        <tbody>
          {data?.map((g) => (
            <tr key={g.id}>
              <td>{g.name}</td>
              <td>{g.finalGrade ? "Final grade" : `→ ${g.nextGrade}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

async function loadStudents() {
  const response = await getStudents();
  const payload = response.data;
  const list = [payload?.students, payload?.data?.students, payload?.data, payload]
    .find(Array.isArray);
  if (!list) throw new Error("Could not read the student list from the server.");
  return list;
}

function Classes({ yearId }) {
  const grades = useLoad(api.gradeLevels);
  const students = useLoad(loadStudents);
  const { data, error, reload } = useLoad(
    () => (yearId ? api.classrooms(yearId) : Promise.resolve([])),
    [yearId]
  );
  const [f, setF] = useState({ stream: "", gradeLevelId: "" });
  const [enr, setEnr] = useState({ studentId: "", classRoomId: "" });
  const act = useAction();
  const enrol = useAction();
  if (!yearId) return null;
  return (
    <Card title="Classes and enrolment">
      <Alert>{error || students.error || act.error}</Alert>
      <div className="row">
        <Field label="Grade">
          <select
            value={f.gradeLevelId}
            onChange={(e) => setF({ ...f, gradeLevelId: e.target.value })}
          >
            <option value="">Select…</option>
            {grades.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Stream (e.g. East)">
          <input
            value={f.stream}
            onChange={(e) => setF({ ...f, stream: e.target.value })}
          />
        </Field>
        <button
          disabled={act.busy || !f.gradeLevelId || !f.stream}
          onClick={() =>
            act.run(async () => {
              await api.createClassroom({
                stream: f.stream,
                academicYearId: yearId,
                gradeLevelId: Number(f.gradeLevelId),
              });
              setF({ ...f, stream: "" });
              await reload();
            })
          }
        >
          Create class
        </button>
      </div>
      {data?.length === 0 && <Empty>No classes in this year yet.</Empty>}
      <ul>
        {data?.map((c) => (
          <li key={c.id}>{c.name} <span className="muted">({c.grade})</span></li>
        ))}
      </ul>

      <h4>Enrol a student</h4>
      <div className="row">
        <Field label="Student">
          <select
            value={enr.studentId}
            disabled={students.loading || !students.data?.length}
            onChange={(e) => setEnr({ ...enr, studentId: e.target.value })}
          >
            <option value="">
              {students.loading ? "Loading students…" : students.data?.length ? "Select…" : "No students available"}
            </option>
            {students.data?.map((student) => (
              <option key={student.studentId} value={student.studentId}>
                {`${student.firstName || ""} ${student.lastName || ""}`.trim() || "Unnamed student"}
                {student.studentId != null ? ` (ID: ${student.studentId})` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Class">
          <select
            value={enr.classRoomId}
            onChange={(e) => setEnr({ ...enr, classRoomId: e.target.value })}
          >
            <option value="">Select…</option>
            {data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <button
          disabled={enrol.busy || !enr.studentId || !enr.classRoomId}
          onClick={() =>
            enrol.run(
              () =>
                api.enroll({
                  studentId: Number(enr.studentId),
                  classRoomId: Number(enr.classRoomId),
                }),
              "Student enrolled"
            )
          }
        >
          Enrol
        </button>
      </div>
      <Alert>{enrol.error}</Alert>
      <Alert kind="ok">{enrol.ok}</Alert>
    </Card>
  );
}

function Policy() {
  const grades = useLoad(api.gradeLevels);
  const [f, setF] = useState({
    gradeLevelId: "",
    minimumAverage: "50",
    subjects: "",
    requireAllResults: true,
  });
  const act = useAction();
  const save = () => {
    const subjectMinimums = {};
    f.subjects
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((pair) => {
        const [name, value] = pair.split(":").map((x) => x.trim());
        if (name && value) subjectMinimums[name] = Number(value);
      });
    return act.run(
      () =>
        api.savePolicy({
          gradeLevelId: f.gradeLevelId ? Number(f.gradeLevelId) : null,
          minimumAverage: f.minimumAverage === "" ? null : Number(f.minimumAverage),
          subjectMinimums,
          requireAllResults: f.requireAllResults,
        }),
      "Policy saved"
    );
  };
  return (
    <Card title="Promotion policy">
      <div className="row">
        <Field label="Applies to">
          <select
            value={f.gradeLevelId}
            onChange={(e) => setF({ ...f, gradeLevelId: e.target.value })}
          >
            <option value="">Default for all grades</option>
            {grades.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
        <Field label="Minimum average %">
          <input
            type="number"
            value={f.minimumAverage}
            onChange={(e) => setF({ ...f, minimumAverage: e.target.value })}
          />
        </Field>
        <Field label="Subject minimums (Maths:40, English:40)">
          <input value={f.subjects} onChange={(e) => setF({ ...f, subjects: e.target.value })} />
        </Field>
        <label>
          <input
            type="checkbox"
            checked={f.requireAllResults}
            onChange={(e) => setF({ ...f, requireAllResults: e.target.checked })}
          />
          All results required
        </label>
        <button disabled={act.busy} onClick={save}>Save policy</button>
      </div>
      <Alert>{act.error}</Alert>
      <Alert kind="ok">{act.ok}</Alert>
    </Card>
  );
}

export default function AcademicSetup() {
  const [year, setYear] = useState(null);
  return (
    <div className="page school-feature">
      <h2>Academic setup</h2>
      <Years year={year} setYear={setYear} />
      <Terms year={year} />
      <Grades />
      <Classes yearId={year?.id} />
      <Policy />
    </div>
  );
}
