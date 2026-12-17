export const getDateOfBirth = (person) => [
  person?.dateOfBirth,
  person?.date_of_birth,
  person?.dob,
  person?.user?.dateOfBirth,
  person?.user?.date_of_birth,
  person?.user?.dob,
  person?.account?.dateOfBirth,
  person?.account?.date_of_birth,
  person?.account?.dob,
].find((dateOfBirth) => typeof dateOfBirth === 'string' && dateOfBirth.trim()) || '';

export const calculateAge = (dateOfBirth) => {
  if (typeof dateOfBirth !== 'string' || !dateOfBirth) return null;
  const [year, month, day] = dateOfBirth.trim().slice(0, 10).split('-').map(Number);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const birthDate = new Date(Date.UTC(year, month - 1, day));
  if (
    birthDate.getUTCFullYear() !== year ||
    birthDate.getUTCMonth() + 1 !== month ||
    birthDate.getUTCDate() !== day
  ) return null;

  const today = new Date();
  let age = today.getFullYear() - year;
  if (
    today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day)
  ) {
    age -= 1;
  }
  return age >= 0 ? age : null;
};

export const normalizePersonAge = (person) => {
  const dateOfBirth = getDateOfBirth(person);
  const calculatedAge = calculateAge(dateOfBirth);
  const suppliedAge = person?.age ?? person?.user?.age ?? person?.account?.age;
  const rawFallbackAge = suppliedAge !== ''
    ? suppliedAge
    : person?.birthYear != null
      ? new Date().getFullYear() - Number(person.birthYear)
      : null;
  const fallbackAge = rawFallbackAge == null || !Number.isFinite(Number(rawFallbackAge))
    ? null
    : Number(rawFallbackAge);
  const age = calculatedAge ?? fallbackAge;

  return {
    ...person,
    dateOfBirth,
    age,
    calculatedAge: calculatedAge ?? person?.calculatedAge ?? age,
  };
};

export const birthDatePayload = (dateOfBirth) => ({
  dateOfBirth,
  date_of_birth: dateOfBirth,
  age: calculateAge(dateOfBirth),
});
