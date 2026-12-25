import { useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Dialog } from "./learning";
import { Button } from "./components/ui/button";
import mainLogo from "./assets/programs/tumo.png";
import { programs, ProgramIcon, type Program } from "./programData";

export function Brand({ interactive = false }: { interactive?: boolean }) {
  const [active, setActive] = useState<Program>();
  if (!interactive)
    return <img src={mainLogo} className="wordmark" alt="TUMO Astana" />;
  return (
    <div className="identity">
      <div className="orbit">
        <img src={mainLogo} alt="TUMO Astana" />
        {programs.map((item, i) => {
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          return (
            <button
              key={item.name}
              type="button"
              title={item.name}
              aria-label={item.name}
              onClick={() => setActive(item)}
              style={{
                left: 50 + 44 * Math.cos(a) + "%",
                top: 50 + 44 * Math.sin(a) + "%",
              }}
            >
              <ProgramIcon program={item} />
            </button>
          );
        })}
      </div>
      {active && (
        <Material program={active} close={() => setActive(undefined)} />
      )}
    </div>
  );
}
function Material({ program, close }: { program: Program; close: () => void }) {
  const [x, y, w, h] = program.frame;
  return (
    <Dialog title={program.name} close={close}>
      <article className="material">
        <svg aria-hidden="true" viewBox={[x, y + 51, 994, 310].join(" ")}>
          <image href={program.src} width={w} height={h} />
        </svg>
        <p>{program.intro}</p>
        {program.levels.map((text, index) => (
          <section key={index}>
            <h3>Уровень {index + 1}</h3>
            <p>{text}</p>
          </section>
        ))}
        <Button asChild variant="outline">
          <a href={program.src} target="_blank" rel="noopener noreferrer">
            Открыть исходный скриншот
            <ArrowUpRight />
          </a>
        </Button>
      </article>
    </Dialog>
  );
}
export function Learning({
  children,
  guide,
}: {
  children: ReactNode;
  guide: boolean;
}) {
  const [active, open] = useState<Program>();
  return (
    <>
      <div className="filters program-switch">
        <button
          aria-pressed={!guide}
          onClick={() => {
            location.hash = "learning";
          }}
        >
          Воркшопы и направления
        </button>
        <button
          aria-pressed={guide}
          onClick={() => {
            location.hash = "materials";
          }}
        >
          Материалы центра
        </button>
      </div>
      {guide ? (
        <section className="programs">
          {programs.map((item) => (
            <button key={item.name} onClick={() => open(item)}>
              <ProgramIcon program={item} />
              <span>
                <b>{item.name}</b>
                <small>{item.intro}</small>
              </span>
              <ArrowUpRight />
            </button>
          ))}
        </section>
      ) : (
        children
      )}
      {active && <Material program={active} close={() => open(undefined)} />}
    </>
  );
}
