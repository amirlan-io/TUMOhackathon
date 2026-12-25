import { useEffect, useRef, useState } from "react";
import rooms from "./assets/rooms.json";
import second from "./assets/floor2.svg?raw";
import third from "./assets/floor3.svg?raw";
import { roomName } from "./learning";
import { MapPin, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "./components/ui/button";
export function Floor({ initial }: { initial: string }) {
  const [room, setRoom] = useState(
    rooms.find((r) => r.room === initial) || rooms[0],
  );
  const [zoom, setZoom] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = box.current!;
    const nodes = root.querySelectorAll<SVGGElement>("[data-room]");
    nodes.forEach((n) => {
      const r = rooms.find((x) => x.svg_id === n.id);
      if (!r) return;
      n.classList.toggle("hit", room === r);
      n.setAttribute("role", "button");
      n.setAttribute("aria-label", roomName(r.room));
      n.setAttribute("tabindex", "0");
      n.onclick = () => setRoom(r);
      n.onkeydown = (e) => {
        if (["Enter", " "].includes(e.key)) {
          e.preventDefault();
          setRoom(r);
        }
      };
    });
    if (zoom) {
      const el = root.querySelector(".hit")?.getBoundingClientRect(),
        area = root.getBoundingClientRect();
      if (el)
        root.scrollBy(
          el.left - area.left + (el.width - area.width) / 2,
          el.top - area.top + (el.height - area.height) / 2,
        );
    }
  }, [room, zoom]);
  return (
    <section className="card map">
      <div className="row">
        <div className="filters">
          {["2", "3"].map((f) => (
            <button
              key={f}
              aria-pressed={room.floor === f}
              onClick={() => setRoom(rooms.find((x) => x.floor === f)!)}
            >
              {f} этаж
            </button>
          ))}
        </div>
        <Button
          variant="outline"
          aria-label={zoom ? "Уменьшить" : "Увеличить"}
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? <ZoomOut /> : <ZoomIn />}
        </Button>
      </div>
      <div className="mapGrid">
        <div
          ref={box}
          className={"plan " + (zoom ? "zoom" : "")}
          dangerouslySetInnerHTML={{
            __html: room.floor === "2" ? second : third,
          }}
        />
        <div>
          <h3>
            <MapPin />
            {roomName(room.room)}
          </h3>
          <p>{room.how_to_get}</p>
          {room.room.startsWith("SL") && <p>Выберите любое свободное место.</p>}
          <div className="rooms">
            {rooms
              .filter((r) => r.floor === room.floor)
              .map((r) => (
                <button
                  key={r.room}
                  aria-pressed={room === r}
                  onClick={() => setRoom(r)}
                >
                  {r.room}
                </button>
              ))}
          </div>
        </div>
      </div>
    </section>
  );
}
