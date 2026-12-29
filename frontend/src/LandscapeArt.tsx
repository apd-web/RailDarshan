import { useId } from "react";

// Scalable illustrations for the route cards and the dashboard masthead.
export function LandscapeArt({ kind = 0 }: { kind?: number }) {
  const id = useId().replace(/:/g, "");
  const ref = (name: string) => "url(#" + id + name + ")";
  const [sky, haze, far, mid, near, water, ink, sun] = [
    [
      "#82c9f9",
      "#fef1d1",
      "#9ebedf",
      "#638aae",
      "#284f79",
      "#8ac5dc",
      "#153863",
      "#fff9dd",
    ],
    [
      "#79c8da",
      "#ffdfad",
      "#82b4b6",
      "#488e91",
      "#18656e",
      "#6bb7b8",
      "#104650",
      "#fff2af",
    ],
    [
      "#f6a678",
      "#ffe2a0",
      "#d89477",
      "#a35962",
      "#6c465b",
      "#e79971",
      "#452e4a",
      "#fff5ce",
    ],
    [
      "#83afef",
      "#e5f2ff",
      "#85a3ce",
      "#5673a6",
      "#32527a",
      "#8eb9df",
      "#1a3962",
      "#fff7dc",
    ],
  ][kind];
  const palm = kind === 1;
  return (
    <svg
      className="art"
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 900 380"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id + "sky"} x2="0" y2="1">
          <stop stopColor={sky} />
          <stop offset=".63" stopColor={haze} />
        </linearGradient>
        <linearGradient id={id + "train"} x2=".1" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".55" stopColor="#e4f2ff" />
          <stop offset="1" stopColor="#93b2d0" />
        </linearGradient>
        <linearGradient id={id + "glass"} x2="1" y2="1">
          <stop stopColor="#294c78" />
          <stop offset=".6" stopColor="#102846" />
          <stop offset="1" stopColor="#507399" />
        </linearGradient>
        <pattern
          id={id + "windows"}
          width="36"
          height="25"
          patternUnits="userSpaceOnUse"
        >
          <rect x="2" y="2" width="31" height="20" rx="3" fill="#162f51" />
          <path d="M3 3H27L14 21H3" fill="#385a80" />
          <path d="M5 4H30" stroke="#7495ad" />
        </pattern>
        <g id={id + "tree"} fill={ink}>
          {palm ? (
            <>
              <path d="M0 0Q-6 -47 13 -96Q0 -55 7 0" />
              {[0, 53, 107, 150, 214, 263, 320].map((r) => (
                <path
                  key={r}
                  transform={"translate(11 -95) rotate(" + r + ")"}
                  d="M0 0Q28 -20 44 9Q28 -3 21 -3L24 1L12 -3L8 1Z"
                />
              ))}
            </>
          ) : (
            <path d="M0 -94L-12 -57L-7 -58L-20 -32L-12 -35L-26 -8H-3V0H3V-9H25L12 -36L18 -34L6 -59L12 -57Z" />
          )}
        </g>
      </defs>
      <path d="M0 0H900V380H0Z" fill={ref("sky")} />
      <circle cx={kind ? 570 : 516} cy="114" r="72" fill={sun} opacity=".19" />
      <circle cx={kind ? 570 : 516} cy="114" r="53" fill={sun} />
      <g fill="#fff" opacity=".66">
        <path d="M80 86H370Q344 77 312 79Q284 51 253 68Q220 18 170 61Q139 57 128 77Z" />
        <path d="M624 69H890Q857 59 830 61Q819 38 789 48Q756 4 715 45Q684 42 675 61Z" />
        <path d="M233 128H561L449 124L420 115L400 116Q376 89 341 116Z" />
      </g>
      <path
        fill={far}
        d="M0 140L87 114L117 119L220 83L323 159L405 121L430 124L496 154L551 134L602 103L628 108L702 50L771 112L808 97L900 149V285H0Z"
      />
      <path
        fill="#fff"
        opacity=".83"
        d="M601 103L628 108L702 50L764 106L706 76L720 98L693 80L675 98L687 74L651 106L637 114Z"
      />
      <path
        fill={mid}
        d="M0 125L143 175L280 139L428 193L550 170L672 125L696 128L754 96L830 129L900 113V265H0Z"
      />
      <path
        fill={near}
        d="M0 174L85 128L180 155L198 151L369 214L502 236L722 173L803 126L900 88V267H0Z"
      />
      <path fill={water} d="M0 245H900V380H0Z" />
      <path
        d="M12 253H622L539 261H374L388 266H221L420 278H73ZM346 326H608L530 332H278Z"
        fill={haze}
        opacity=".52"
      />
      <g stroke={ink} fill="none" strokeWidth="2" strokeLinecap="round">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            transform={
              "translate(" + (366 + i * 33) + " " + [90, 67, 79][i] + ")"
            }
            d="M-9 -4Q-4 -4 0 2Q3 -4 10 -5"
          />
        ))}
      </g>
      {kind === 2 && (
        <g fill={ink} transform="translate(295 100)">
          <rect x="10" y="60" width="238" height="86" />
          {[0, 60, 180, 240].map((x) => (
            <path
              key={x}
              transform={"translate(" + x + " 0)"}
              d="M-9 140V40H-13L0 18L13 40H9V140Z"
            />
          ))}
          <path d="M70 64Q62 35 120 3Q178 35 170 64Z" />
        </g>
      )}
      <path fill={near} d="M900 201Q750 203 611 300L242 380H900Z" />
      <path
        fill={ink}
        d="M0 278L221 316L442 380H0ZM900 235L680 280L462 380H900Z"
      />
      {Array.from({ length: 18 }, (_, i) => (
        <use
          key={i}
          href={"#" + id + "tree"}
          transform={
            "translate(" +
            (690 + i * 15) +
            " " +
            (306 - i * 4) +
            ") scale(" +
            (0.32 + ((i * 17) % 11) / 15) +
            ")"
          }
          fill={ink}
        />
      ))}
      {kind === 1 && (
        <g fill={ink}>
          <path d="M201 265Q310 289 489 258L461 285H233ZM248 264Q247 209 309 209H379Q425 209 437 264Z" />
          <path
            d="M268 251V235H300V251ZM318 251V235H350V251ZM368 251V235H400V251Z"
            fill={sun}
          />
          {[75, 133, 217, 624, 702].map((x, i) => (
            <use
              key={x}
              href={"#" + id + "tree"}
              transform={
                "translate(" +
                x +
                " " +
                (i < 3 ? 305 : 296) +
                ") scale(" +
                (1.3 + (i % 2) * 0.4) +
                ")"
              }
            />
          ))}
        </g>
      )}
      {kind === 2 && (
        <g fill={ink}>
          {[50, 95, 127, 173, 219, 610, 642, 699, 740, 805].map((x, i) => (
            <rect
              key={x}
              x={x}
              y={180 - ((i * 37) % 103)}
              width="39"
              height={65 + ((i * 37) % 103)}
            />
          ))}
          <path d="M10 300H880V310H10ZM203 307L215 127L227 307ZM650 307L662 127L674 307Z" />
          <path
            stroke={ink}
            strokeWidth="4"
            fill="none"
            d="M0 295Q160 278 215 131Q426 449 662 131Q745 278 900 295"
          />
        </g>
      )}
      {kind === 3 && (
        <g fill={ink}>
          <path
            d="M0 212H900V229H0ZM183 371Q438 65 716 371H686Q438 105 223 371Z"
            fillRule="evenodd"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={"translate(" + (205 + i * 76) + " 191)"}>
              <rect width="74" height="20" rx="3" fill="#bc4235" />
              <path
                d="M4 8H70"
                stroke="#f2dcaa"
                strokeWidth="7"
                strokeDasharray="8 3"
              />
            </g>
          ))}
        </g>
      )}
      {!kind && (
        <g transform="translate(0 11)">
          <g fill={ink}>
            {[75, 214, 353, 492, 631, 770].map((x) => (
              <path
                key={x}
                transform={"translate(" + x + " " + (280 - x * 0.077) + ")"}
                d="M0 0V133H20V0Z M-9 0H29L24 22H-4Z"
              />
            ))}
          </g>
          <path fill={ink} d="M0 266L900 201V223L0 300Z" />
          <path d="M0 275L900 208" stroke="#7990af" strokeWidth="5" />
          <g stroke={ink} fill="none" strokeWidth="2">
            <path d="M165 82Q376 119 571 63Q750 99 912 44" />
            <path d="M182 123L900 90" />
            {[236, 622, 850].map((x, i) => (
              <path
                key={x}
                transform={"translate(" + x + " " + -i * 14 + ")"}
                d="M0 260V60H5V260M4 78L-50 121H4M-50 121L4 115"
              />
            ))}
          </g>
          <g transform="translate(302 142) rotate(-4)">
            <g transform="scale(1.03 1)">
              <path fill="#142c49" d="M35 102H655V122H42Z" />
              {Array.from({ length: 12 }, (_, i) => (
                <circle
                  key={i}
                  cx={80 + i * 48}
                  cy="118"
                  r="9"
                  fill="#091f36"
                />
              ))}
              <path
                d="M8 100Q10 69 57 23Q82 2 116 1H650V109H30Z"
                fill={ref("train")}
              />
              <path d="M109 14H650V62H99L78 46Z" fill="#1750a6" />
              <path d="M108 23H654V51H106Z" fill="#0e345f" />
              <rect
                x="115"
                y="25"
                width="537"
                height="25"
                fill={ref("windows")}
              />
              <path d="M13 83L59 102H650V111H31Z" fill="#1a509d" />
              <path
                d="M24 78L69 88H650"
                stroke="#ea7726"
                strokeWidth="4"
                fill="none"
              />
              <path
                d="M8 96Q1 75 39 34Q63 8 91 9L124 11L97 71L85 106L35 114Z"
                fill="#f7fafc"
              />
              <path
                d="M22 58Q55 11 89 15L110 16L88 59Q82 65 67 64L24 62Z"
                fill={ref("glass")}
              />
              <path
                d="M35 52L64 24L82 21L61 52Z"
                fill="#759fb9"
                opacity=".52"
              />
              <path d="M110 16L142 14L119 63L87 77Z" fill="#1853b1" />
              <path
                d="M7 91Q31 106 83 95L111 86L93 114L36 119Q9 114 7 91Z"
                fill="#16468e"
              />
              <path
                d="M11 79L31 82L33 87L10 85ZM60 81L90 74L84 83L61 87Z"
                fill="#102b51"
              />
              <path
                d="M66 82L82 78M15 82L26 84"
                stroke="#ffc95a"
                strokeWidth="3"
              />
              <circle cx="44" cy="85" r="5" fill="#1a4793" />
              {[144, 320, 366, 542, 588].map((x) => (
                <g key={x} transform={"translate(" + x + " 0)"}>
                  <rect
                    x="0"
                    y="9"
                    width="24"
                    height="91"
                    rx="3"
                    fill="#2862bb"
                    stroke="#123974"
                  />
                  <rect
                    x="4"
                    y="24"
                    width="16"
                    height="27"
                    rx="3"
                    fill="#112d59"
                  />
                  <path stroke="#aacbff" d="M4 79H19M3 86H21" />
                </g>
              ))}
              {[354, 576].map((x) => (
                <rect
                  key={x}
                  x={x}
                  y="2"
                  width="7"
                  height="115"
                  fill="#112d48"
                />
              ))}
            </g>
          </g>
        </g>
      )}
      {!kind && <path fill="#143c60" d="M401 380L756 326L900 263V380Z" />}
    </svg>
  );
}
