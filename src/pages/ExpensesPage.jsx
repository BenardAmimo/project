import { useState } from "react";
import { moneyApi } from "../moneyApi";
import { Card, Table, Pill, Err, Field, inputStyle, btn, kes, when, useLoad, useAct } from "./ui";

const TIER = { DIRECT: "One approval", QUOTES: "Needs procurement (quotes)", TENDER: "Needs procurement (formal tender)" };

/**
 * Routine expenses: small direct purchases with one approval.
 * Anything that needs quotes or a tender is run in Procurement (Purchases tab),
 * where suppliers bid for themselves and a committee evaluates the bids.
 */
function ExpenseRow({ e, suppliers, canApprove, act, busy }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState({ supplierId: "", amount: "" });
  const [inv, setInv] = useState({ invoiceNumber: "", invoiceAmount: "" });
  const direct = e.tier === "DIRECT";

  return (
    <Card title={`${e.title} · ${kes(e.estimatedAmount)}`} right={<Pill s={e.status} />}>
      <div style={{ fontSize: 13, color: "#555" }}>
        {TIER[e.tier] || e.tier} · requested by {e.requestedBy}
        {e.tier === "TENDER" && e.biddingClosesAt && <> · bidding closes {when(e.biddingClosesAt)}</>}
        {e.supplierName && <> · supplier <b>{e.supplierName}</b> at <b>{kes(e.awardedAmount)}</b></>}
        {e.firstApprover && <> · approved by {e.firstApprover}{e.finalApprover && e.finalApprover !== e.firstApprover ? ` and ${e.finalApprover}` : ""}</>}
        {e.rejectReason && <> · rejected: {e.rejectReason}</>}
      </div>
      <button style={btn("ghost")} onClick={() => setOpen(!open)}>{open ? "Hide steps" : "Steps"}</button>

      {open && (
        <div style={{ marginTop: 8 }}>
          {!direct && e.status === "REQUESTED" && (
            <p style={{ fontSize: 13, background: "#fff7e0", padding: 8, borderRadius: 6 }}>
              This amount is above the direct-purchase limit. Raise it as a purchase request in the
              <b> Purchases</b> tab: approved suppliers bid for it there and a committee evaluates the bids.
            </p>
          )}

          {direct && e.status === "REQUESTED" && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0" }}>
              <select style={inputStyle} value={pick.supplierId} onChange={(ev) => setPick({ ...pick, supplierId: ev.target.value })}>
                <option value="">Supplier…</option>
                {suppliers.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <input style={inputStyle} type="number" placeholder="Agreed price" value={pick.amount} onChange={(ev) => setPick({ ...pick, amount: ev.target.value })} />
              <button
                style={btn()}
                disabled={busy || !pick.supplierId || !pick.amount}
                onClick={() => act(() => moneyApi.award(e.id, {
                  quoteId: null,
                  supplierId: Number(pick.supplierId),
                  amount: Number(pick.amount),
                  justification: "",
                }))}
              >
                Choose supplier
              </button>
            </div>
          )}

          {e.status === "AWAITING_APPROVAL" && canApprove && (
            <div>
              <button style={btn()} disabled={busy} onClick={() => act(() => moneyApi.approveExpense(e.id))}>Approve</button>
              <button style={btn("danger")} onClick={() => { const r = window.prompt("Reason?"); if (r) act(() => moneyApi.rejectExpense(e.id, r)); }}>Reject</button>
            </div>
          )}

          {e.status === "APPROVED" && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input style={inputStyle} placeholder="Invoice number" value={inv.invoiceNumber} onChange={(ev) => setInv({ ...inv, invoiceNumber: ev.target.value })} />
              <input style={inputStyle} type="number" placeholder="Invoice amount" value={inv.invoiceAmount} onChange={(ev) => setInv({ ...inv, invoiceAmount: ev.target.value })} />
              <button
                style={btn()}
                disabled={busy || !inv.invoiceNumber || !inv.invoiceAmount}
                onClick={() => act(() => moneyApi.receive(e.id, { invoiceNumber: inv.invoiceNumber, invoiceAmount: Number(inv.invoiceAmount) }))}
              >
                Goods received, invoice matches
              </button>
            </div>
          )}

          {e.status === "RECEIVED" && <button style={btn()} disabled={busy} onClick={() => act(() => moneyApi.orderExpense(e.id))}>Create payment order</button>}
          {e.status === "PAYMENT_ORDERED" && <p>Payment order created. Pay it from the Payments tab.</p>}
        </div>
      )}
    </Card>
  );
}

export default function ExpensesPage({ canApprove }) {
  const exps = useLoad(moneyApi.expenses);
  const sups = useLoad(moneyApi.suppliers);
  const rules = useLoad(moneyApi.expenseRules);
  const { act, error, busy } = useAct(async () => { await Promise.all([exps.reload(), sups.reload()]); });
  const [f, setF] = useState({ title: "", description: "", category: "", estimatedAmount: "" });
  const [s, setS] = useState({ name: "", contactPerson: "", phone: "", email: "", kraPin: "", active: true });
  const r = rules.data;
  const est = Number(f.estimatedAmount);
  const needsProcurement = !!r && est > 0 && est >= r.quotesFrom;
  const tier = !r || !est ? ""
    : needsProcurement
      ? `This is above ${kes(r.quotesFrom)}. Raise it as a purchase request in the Purchases tab instead.`
      : "One approval, no quotes needed.";
  const loadErrors = [
    error && `Expense actions: ${error}`,
    exps.error && `Expense requests: ${exps.error}`,
    sups.error && `Expense suppliers: ${sups.error}`,
    rules.error && `Expense rules: ${rules.error}`,
  ].filter(Boolean);

  return (
    <div>
      <Err text={loadErrors.join(" · ")} />
      <p style={{ fontSize: 13, color: "#555" }}>
        This page is for routine, small purchases that need one approval. Anything that needs quotes or a
        tender is handled in the <b>Purchases</b> tab, where suppliers apply, bid and are evaluated.
      </p>

      <Card title="New expense request">
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
          <Field label="What is needed"><input style={inputStyle} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Category"><input style={inputStyle} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field>
          <Field label="Description"><input style={{ ...inputStyle, minWidth: 280 }} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Field label="Estimated cost"><input style={inputStyle} type="number" value={f.estimatedAmount} onChange={(e) => setF({ ...f, estimatedAmount: e.target.value })} /></Field>
          <button
            style={btn()}
            disabled={busy || needsProcurement || !f.title || !est}
            onClick={() => act(async () => {
              await moneyApi.createExpense({ ...f, estimatedAmount: est });
              setF({ title: "", description: "", category: "", estimatedAmount: "" });
            })}
          >
            Raise request
          </button>
        </div>
        {tier && <p><b>Rule for this amount:</b> {tier}</p>}
        {r && <p style={{ fontSize: 12, color: "#777" }}>Direct purchases up to {kes(r.quotesFrom)}. Above that, use the Purchases tab.</p>}
      </Card>

      {(exps.data || []).map((e) => (
        <ExpenseRow key={e.id} e={e} suppliers={sups.data || []} canApprove={canApprove} act={act} busy={busy} />
      ))}

      <Card title="Suppliers for direct purchases">
        <p style={{ fontSize: 13, color: "#555" }}>
          Suppliers for formal purchases register themselves and are approved in the Purchases tab. This list is only
          for small, direct purchases from shops and local vendors.
        </p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end" }}>
          <Field label="Name"><input style={inputStyle} value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></Field>
          <Field label="Contact"><input style={inputStyle} value={s.contactPerson} onChange={(e) => setS({ ...s, contactPerson: e.target.value })} /></Field>
          <Field label="Phone"><input style={inputStyle} value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} /></Field>
          <Field label="KRA PIN"><input style={inputStyle} value={s.kraPin} onChange={(e) => setS({ ...s, kraPin: e.target.value })} /></Field>
          <button
            style={btn()}
            disabled={busy || !s.name}
            onClick={() => act(async () => {
              await moneyApi.saveSupplier(null, s);
              setS({ name: "", contactPerson: "", phone: "", email: "", kraPin: "", active: true });
            })}
          >
            Add supplier
          </button>
        </div>
        <Table head={["Id", "Name", "Contact", "Phone", "KRA PIN"]} rows={(sups.data || []).map((x) => [x.id, x.name, x.contactPerson, x.phone, x.kraPin])} />
        <p style={{ fontSize: 12, color: "#777" }}>After adding a supplier, set how they want to be paid in the Payment details tab (type Supplier, reference = the Id above).</p>
      </Card>
    </div>
  );
}