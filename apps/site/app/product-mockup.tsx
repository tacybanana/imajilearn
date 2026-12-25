import { CheckCircleIcon, ClockIcon, SlidersHorizontalIcon } from "@phosphor-icons/react/ssr";

const lessons = [
  { time: "07.30", cells: ["IPAS", "Matematika", "PJOK"] },
  { time: "08.40", cells: ["Matematika", "Bahasa Indonesia", "Seni Rupa"] },
  { time: "10.00", cells: ["PJOK", "IPAS", "Matematika"] },
];

/** A picture of both products built from markup, so it stays sharp and needs no image download. */
export function ProductMockup() {
  return (
    <div className="mockup" role="img" aria-label="Contoh tampilan visual pecahan di ImajiLearn Guru dan jadwal kelas di ImajiLearn Sekolah">
      <div className="window window-school" aria-hidden>
        <div className="window-title">
          <strong>Jadwal Senin</strong>
          <span className="live">
            <ClockIcon size={14} weight="bold" /> 08.52 WIB
          </span>
        </div>
        <table>
          <thead>
            <tr>
              <th />
              <th>4A</th>
              <th>5A</th>
              <th>5B</th>
            </tr>
          </thead>
          <tbody>
            {lessons.map((row, index) => (
              <tr key={row.time} className={index === 1 ? "now" : undefined}>
                <th>{row.time}</th>
                {row.cells.map((cell, column) => (
                  <td key={column}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="presence">
          <CheckCircleIcon size={20} weight="fill" />
          <strong>26 dari 28</strong>
          <span>hadir di 5A</span>
        </div>
      </div>

      <div className="window window-guru" aria-hidden>
        <div className="window-title">
          <strong>Pecahan senilai</strong>
          <span className="chip">Kelas 5</span>
        </div>
        <div className="fraction">
          <span>1/2</span>
          <div className="bar">
            <i className="on" />
            <i />
          </div>
        </div>
        <div className="fraction">
          <span>2/4</span>
          <div className="bar">
            <i className="on" />
            <i className="on" />
            <i />
            <i />
          </div>
        </div>
        <div className="fraction">
          <span>4/8</span>
          <div className="bar">
            {Array.from({ length: 8 }, (_, i) => (
              <i key={i} className={i < 4 ? "on" : undefined} />
            ))}
          </div>
        </div>
        <div className="slider">
          <SlidersHorizontalIcon size={18} weight="bold" />
          <div>
            <b />
          </div>
          8 bagian
        </div>
      </div>
      <span className="sample" aria-hidden>
        Data contoh
      </span>
    </div>
  );
}
