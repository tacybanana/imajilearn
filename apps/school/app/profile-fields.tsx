import type { Schemas } from "@imajilearn/api-client";
import { SelectField, TextField, text } from "@imajilearn/ui";

type Profile = Pick<Schemas["School"], "name" | "npsn" | "district" | "timezone" | "academicYear" | "semester">;

/** The school year starts in July. */
export function currentPeriod(now = new Date()) {
  const secondHalf = now.getMonth() >= 6;
  return { academicYear: now.getFullYear() - (secondHalf ? 0 : 1), semester: secondHalf ? 1 : 2 };
}

export function readProfile(data: FormData): Profile {
  return {
    name: text(data, "name"),
    npsn: text(data, "npsn"),
    district: text(data, "district"),
    timezone: text(data, "timezone") as Profile["timezone"],
    academicYear: Number(text(data, "academicYear")),
    semester: Number(text(data, "semester")) as Profile["semester"],
  };
}

export function ProfileFields({ field, value }: { field: (name: string) => string | undefined; value?: Profile }) {
  const period = value ?? currentPeriod();
  const years = [period.academicYear - 1, period.academicYear, period.academicYear + 1];
  return (
    <>
      <TextField label="Nama sekolah" name="name" required maxLength={100} defaultValue={value?.name} error={field("name")} />
      <div className="columns">
        <TextField label="NPSN" name="npsn" inputMode="numeric" pattern="[0-9]{8}" title="8 angka" maxLength={8} hint="8 angka" defaultValue={value?.npsn} error={field("npsn")} />
        <TextField label="Kabupaten atau kota" name="district" maxLength={100} defaultValue={value?.district} error={field("district")} />
      </div>
      <SelectField label="Zona waktu" name="timezone" defaultValue={value?.timezone ?? "Asia/Jakarta"} error={field("timezone")}>
        <option value="Asia/Jakarta">WIB</option>
        <option value="Asia/Makassar">WITA</option>
        <option value="Asia/Jayapura">WIT</option>
      </SelectField>
      <div className="columns">
        <SelectField label="Tahun ajaran" name="academicYear" defaultValue={period.academicYear} error={field("academicYear")}>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}/{year + 1}
            </option>
          ))}
        </SelectField>
        <SelectField label="Semester" name="semester" defaultValue={period.semester} error={field("semester")}>
          <option value={1}>1</option>
          <option value={2}>2</option>
        </SelectField>
      </div>
    </>
  );
}
