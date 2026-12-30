// Drawn samples of what the shop makes. They always show this template artwork, never the customer's photo.
const INK = '#2a0e3a';

function Person({ x = 0, y = 0, s = 1, skin = '#e8b48c', hair = '#2b1a17', top = '#2563eb', long = false }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {long && <path d="M-19 -6c0-19 8-28 19-28s19 9 19 28v28h-38z" fill={hair} />}
      <path d="M-30 50c0-18 12-26 30-26s30 8 30 26z" fill={top} />
      <path d="M-7 12h14v14c0 4-3 7-7 7s-7-3-7-7z" fill={skin} />
      <path d="M-7 17c4 5 10 5 14 0v4c-4 5-10 5-14 0z" fill="#000" opacity=".12" />
      <ellipse cx="0" cy="-3" rx="14.5" ry="18" fill={skin} />
      {long
        ? <path d="M-15 -4c0-14 6-20 15-20s15 6 15 20c-5-3-9-8-11-12-4 6-11 10-19 12z" fill={hair} />
        : <path d="M-15.500 -5c-2-15 6-21 16-21 9 0 17 6 15 21-2-4-3-7-4-9-7 2-17 2-23-1-2 3-3 6-4 10z" fill={hair} />}
      <circle cx="-5.500" cy="-1" r="1.500" fill="#23150f" /><circle cx="5.500" cy="-1" r="1.500" fill="#23150f" />
      <path d="M-4.500 7c3 2.800 6 2.800 9 0" stroke="#8a3d2c" strokeWidth="1.500" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Qr({ x, y, size, color = '#111827' }) {
  const n = 21;
  const cells = [];
  const finder = (r, c) => (r < 8 && c < 8) || (r < 8 && c > n - 9) || (r > n - 9 && c < 8);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!finder(r, c) && ((r * 7 + c * 13 + r * c * 3 + ((r ^ c) * 5)) % 11) < 5) cells.push(`M${c} ${r}h1v1h-1z`);
  }
  return (
    <g transform={`translate(${x} ${y}) scale(${size / n})`} fill={color}>
      <path d={cells.join('')} />
      {[[0, 0], [n - 7, 0], [0, n - 7]].map(([a, b]) => (
        <g key={`${a}-${b}`}>
          <path fillRule="evenodd" d={`M${a} ${b}h7v7h-7zM${a + 1} ${b + 1}v5h5v-5z`} />
          <rect x={a + 2} y={b + 2} width="3" height="3" />
        </g>
      ))}
    </g>
  );
}

const Shadow = ({ cx, cy, rx, ry = 9, o = 0.16 }) => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={INK} opacity={o} />;

const Star = ({ x, y, r = 6, fill = '#fbbf24' }) => (
  <path transform={`translate(${x} ${y}) scale(${r / 10})`} fill={fill}
    d="M0-10 2.900-3.300 10-2.900 4.500 1.800 6.200 9 0 5-6.200 9-4.500 1.800-10-2.900-2.900-3.300z" />
);

function Sunset({ w, h, id }) {
  return (
    <svg width={w} height={h} viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fb923c" /><stop offset=".6" stopColor="#fcd34d" /><stop offset="1" stopColor="#fef3c7" /></linearGradient></defs>
      <rect width="120" height="90" fill={`url(#${id})`} />
      <circle cx="78" cy="42" r="12" fill="#fffbeb" />
      <path d="M0 62 28 34l20 20 18-14 54 40v10H0z" fill="#9a5b7f" />
      <path d="M0 74 34 54l30 18 26-12 30 14v16H0z" fill="#5b2a57" />
      <path d="M0 84c30-8 80-8 120 0v6H0z" fill="#351338" />
    </svg>
  );
}

const SCENES = {
  PASSPORT_PHOTO: () => {
    const cols = [0, 1, 2, 3];
    return (
      <>
        <rect width="400" height="300" fill="#dceafe" />
        <circle cx="350" cy="40" r="90" fill="#c7dcfd" />
        <g transform="rotate(-6 190 150)">
          <rect x="62" y="52" width="232" height="176" rx="4" fill={INK} opacity=".13" transform="translate(5 9)" />
          <rect x="62" y="52" width="232" height="176" rx="4" fill="#fff" />
          {[0, 1].map(r => cols.map(c => (
            <svg key={`${r}${c}`} x={74 + c * 54} y={64 + r * 80} width="48" height="70" viewBox="-30 -40 60 88" preserveAspectRatio="xMidYMid slice">
              <rect x="-40" y="-50" width="80" height="110" fill="#bfdbfe" /><Person s={0.95} y={3} top="#1e3a5f" />
            </svg>
          )))}
        </g>
        <g transform="rotate(7 306 178)">
          <rect x="248" y="106" width="112" height="146" rx="5" fill={INK} opacity=".18" transform="translate(4 8)" />
          <rect x="248" y="106" width="112" height="146" rx="5" fill="#fff" />
          <svg x="255" y="113" width="98" height="132" viewBox="-32 -42 64 90" preserveAspectRatio="xMidYMid slice">
            <rect x="-40" y="-50" width="80" height="110" fill="#bfdbfe" /><Person y={3} top="#1e3a5f" />
          </svg>
        </g>
      </>
    );
  },
  MAGAZINE: () => (
    <>
      <rect width="400" height="300" fill="#fde4e4" /><circle cx="60" cy="250" r="110" fill="#fbd3d3" />
      <Shadow cx={205} cy={268} rx={150} />
      <g transform="rotate(8 270 160)">
        <rect x="196" y="52" width="142" height="198" rx="3" fill="#fff" stroke="#ead1d1" />
        <rect x="208" y="64" width="118" height="82" fill="#fed7aa" />
        <svg x="208" y="64" width="118" height="82"><Sunset w={118} h={82} id="mg-sun" /></svg>
        {[158, 168, 178, 188, 198, 208, 218, 228].map((y, i) => <rect key={y} x="208" y={y} width={i % 4 === 3 ? 70 : 118} height="4" rx="2" fill="#e5d5d8" />)}
      </g>
      <g transform="rotate(-5 150 160)">
        <rect x="76" y="34" width="158" height="222" rx="3" fill={INK} opacity=".2" transform="translate(6 8)" />
        <rect x="76" y="34" width="158" height="222" rx="3" fill="#7c1d3f" />
        <circle cx="155" cy="158" r="66" fill="#a83259" />
        <text x="155" y="68" textAnchor="middle" fontFamily="Georgia, serif" fontWeight="700" fontSize="22" fill="#fff" letterSpacing="0">OUR STORY</text>
        <text x="155" y="82" textAnchor="middle" fontSize="7.500" fill="#fbcfe0" letterSpacing="2">ANNIVERSARY SPECIAL</text>
        <Person x={124} y={164} s={1.4} top="#f8fafc" /><Person x={187} y={172} s={1.32} long skin="#eec09b" top="#f59e0b" />
        <path d="M76 226h158v27a3 3 0 0 1-3 3H79a3 3 0 0 1-3-3z" fill="#4c0f26" />
        <text x="88" y="242" fontSize="9" fontWeight="700" fill="#fde68a">Riya &amp; Kabir</text>
        <text x="88" y="251" fontSize="6.500" fill="#fff">10 years, 100 memories</text>
        <rect x="76" y="34" width="7" height="222" fill="#000" opacity=".16" />
      </g>
    </>
  ),
  PHOTO_FRAME: () => (
    <>
      <rect width="400" height="300" fill="#e7efe6" /><rect y="238" width="400" height="62" fill="#c99b6d" /><rect y="238" width="400" height="6" fill="#b1845a" />
      <g>
        <rect x="70" y="28" width="196" height="156" fill={INK} opacity=".16" transform="translate(6 9)" />
        <rect x="70" y="28" width="196" height="156" fill="#6b4226" /><rect x="76" y="34" width="184" height="144" fill="#8a5a36" />
        <rect x="84" y="42" width="168" height="128" fill="#fffdf8" />
        <svg x="100" y="56" width="136" height="100"><Sunset w={136} h={100} id="fr-sun" /></svg>
        <path d="M84 42h60l-40 128H84z" fill="#fff" opacity=".12" />
      </g>
      <Shadow cx={312} cy={262} rx={58} ry={7} />
      <g transform="rotate(3 312 200)">
        <rect x="264" y="136" width="96" height="124" rx="4" fill="#1f2937" /><rect x="273" y="145" width="78" height="106" fill="#fff" />
        <svg x="279" y="151" width="66" height="94" viewBox="-33 -46 66 94"><rect x="-33" y="-46" width="66" height="94" fill="#fde68a" /><Person y={2} long top="#db2777" skin="#eec09b" /></svg>
      </g>
      <Shadow cx={42} cy={262} rx={32} ry={6} />
      <path d="M22 214h40l-6 46H28z" fill="#e2725b" />
      <path d="M42 216c-4-30-20-40-30-40 0 22 12 36 30 40zM42 216c0-34 8-52 24-62 6 26-4 50-24 62z" fill="#3f7d58" />
    </>
  ),
  POSTCARD: () => (
    <>
      <rect width="400" height="300" fill="#fdecc8" /><circle cx="340" cy="260" r="110" fill="#fbdf9f" />
      <g transform="rotate(7 250 190)">
        <rect x="138" y="118" width="214" height="142" rx="4" fill={INK} opacity=".15" transform="translate(5 8)" />
        <rect x="138" y="118" width="214" height="142" rx="4" fill="#fffdf7" />
        <path d="M246 132v114" stroke="#d9c9a8" /><rect x="312" y="130" width="28" height="34" fill="#f97316" />
        <text x="326" y="153" textAnchor="middle" fontSize="16" fill="#fff" fontFamily="Georgia, serif">₹</text>
        <g fill="none" stroke="#7c1d3f" opacity=".55"><circle cx="300" cy="150" r="14" /><circle cx="300" cy="150" r="10" /></g>
        {[186, 202, 218, 234].map(y => <path key={y} d={`M258 ${y}h80`} stroke="#cdb990" />)}
        {[222, 232, 242].map((y, i) => <rect key={y} x="152" y={y} width={[78, 70, 48][i]} height="3" rx="1.500" fill="#a5b4cf" />)}
      </g>
      <g transform="rotate(-8 160 120)">
        <rect x="44" y="40" width="226" height="150" rx="4" fill={INK} opacity=".18" transform="translate(5 8)" />
        <rect x="44" y="40" width="226" height="150" rx="4" fill="#fff" />
        <svg x="52" y="48" width="210" height="134" viewBox="0 0 210 134">
          <defs><linearGradient id="pc-sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#38bdf8" /><stop offset="1" stopColor="#e0f2fe" /></linearGradient></defs>
          <rect width="210" height="134" fill="url(#pc-sky)" /><circle cx="176" cy="28" r="13" fill="#fef08a" />
          <g fill="#e2725b">
            <path d="M35 134V76h140v58z" /><path d="M55 76V54h100v22zM75 54V36h60v18z" />
            {[45, 65, 85, 105, 125, 145, 165].map(x => <path key={x} d={`M${x - 9} 78a9 11 0 0 1 18 0z`} />)}
            {[65, 85, 105, 125, 145].map(x => <path key={x} d={`M${x - 9} 56a9 11 0 0 1 18 0z`} />)}
            {[85, 105, 125].map(x => <path key={x} d={`M${x - 9} 38a9 12 0 0 1 18 0z`} />)}
          </g>
          <g fill="#8f3a2c">
            {[[86, [45, 65, 85, 105, 125, 145, 165]], [108, [45, 65, 85, 125, 145, 165]], [60, [65, 85, 105, 125, 145]], [40, [85, 105, 125]]].map(([y, xs]) =>
              xs.map(x => <path key={`${x}${y}`} d={`M${x - 5} ${y + 11}v-7a5 5 0 0 1 10 0v7z`} />))}
            <path d="M97 134v-18a8 8 0 0 1 16 0v18z" />
          </g>
          <path d="M0 126h210v8H0z" fill="#fcd9a8" />
          <text x="12" y="28" fontSize="19" fill="#fff" fontFamily="Georgia, serif" fontStyle="italic" fontWeight="700">Hello Jaipur</text>
        </svg>
      </g>
    </>
  ),
  CHOCOLATE_WRAPPER: () => (
    <>
      <rect width="400" height="300" fill="#e4e0fb" /><circle cx="70" cy="50" r="100" fill="#d5cff8" />
      <Shadow cx={205} cy={236} rx={150} ry={12} />
      <g transform="rotate(-9 200 150)">
        <g>
          <rect x="290" y="92" width="74" height="112" rx="6" fill="#4a2614" />
          {[0, 1].map(c => [0, 1, 2].map(r => <g key={`${c}${r}`}><rect x={297 + c * 32} y={98 + r * 34} width="28" height="30" rx="3" fill="#6b3a20" /><path d={`M${299 + c * 32} ${100 + r * 34}h24l-4 4h-16v18l-4 4z`} fill="#8a5130" /></g>))}
        </g>
        <path d="M282 86l14 6-5 8 9 10-8 11 9 11-9 11 8 11-9 11 7 11-9 9 5 9-12 6z" fill="#d8dde6" />
        <rect x="34" y="84" width="252" height="128" rx="5" fill="#4338ca" />
        <path d="M34 89a5 5 0 0 1 5-5h247v12H34zM34 200h252v12H39a5 5 0 0 1-5-5z" fill="#fbbf24" />
        <circle cx="86" cy="148" r="38" fill="#fff" />
        <svg x="52" y="114" width="68" height="68" viewBox="-34 -34 68 68">
          <defs><clipPath id="cw-c"><circle r="34" /></clipPath></defs>
          <g clipPath="url(#cw-c)"><rect x="-34" y="-34" width="68" height="68" fill="#bae6fd" /><Person y={6} s={1.05} top="#f97316" /><path d="M-13-17 1-40l12 23z" fill="#f43f5e" /></g>
        </svg>
        <text x="200" y="132" textAnchor="middle" fontSize="13" fill="#fde68a" fontWeight="700" letterSpacing="2">HAPPY BIRTHDAY</text>
        <text x="200" y="166" textAnchor="middle" fontSize="33" fill="#fff" fontFamily="Georgia, serif" fontStyle="italic" fontWeight="700">Aarav</text>
        <text x="200" y="186" textAnchor="middle" fontSize="10" fill="#c7d2fe">12 January</text>
        <Star x={142} y={112} r={5} /><Star x={262} y={114} r={6} /><Star x={256} y={184} r={5} /><Star x={142} y={184} r={4} />
        <path d="M34 84h40l-26 128H39a5 5 0 0 1-5-5z" fill="#fff" opacity=".08" />
      </g>
    </>
  ),
  NFC_STANDEE: () => (
    <>
      <rect width="400" height="300" fill="#d5f2ea" /><rect y="232" width="400" height="68" fill="#a8d9cb" />
      <Shadow cx={160} cy={256} rx={104} />
      <path d="M74 250 84 236h154l10 14z" fill="#e8fbf5" stroke="#8fcabb" />
      <rect x="86" y="32" width="150" height="208" rx="10" fill="#0f5b4b" />
      <rect x="86" y="32" width="150" height="208" rx="10" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3" />
      <text x="161" y="64" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff">Review us</text>
      <g>{[0, 1, 2, 3, 4].map(i => <Star key={i} x={125 + i * 18} y={80} r={7} />)}</g>
      <rect x="116" y="98" width="90" height="90" rx="8" fill="#fff" /><Qr x={124} y={106} size={74} />
      <rect x="114" y="200" width="94" height="24" rx="12" fill="#fbbf24" />
      <text x="161" y="216" textAnchor="middle" fontSize="11.500" fontWeight="800" fill="#3b2500">TAP OR SCAN</text>
      <g fill="none" stroke="#0f766e" strokeWidth="5" strokeLinecap="round"><path d="M254 122c7 12 7 28 0 40" /><path d="M268 112c11 18 11 42 0 60" opacity=".55" /></g>
      <g transform="rotate(14 330 160)">
        <rect x="292" y="78" width="80" height="158" rx="13" fill="#111827" /><rect x="297" y="84" width="70" height="146" rx="9" fill="#fff" />
        <circle cx="332" cy="118" r="17" fill="#0f766e" /><path d="M324 118l6 6 11-12" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="309" y="146" width="46" height="5" rx="2.500" fill="#cbd5e1" /><rect x="315" y="157" width="34" height="5" rx="2.500" fill="#e2e8f0" />
        <rect x="307" y="198" width="50" height="17" rx="8.500" fill="#0f766e" />
      </g>
    </>
  ),
  BRAND_STICKER: () => {
    const Badge = ({ x, y, s = 1, bg = '#7c1d3f' }) => (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <circle r="35" fill="#fff" /><circle r="31.500" fill={bg} /><circle r="26" fill="none" stroke="#fde68a" strokeWidth="1.200" strokeDasharray="2 2.500" />
        <path d="M0-19c7 6 7 13 0 19-7-6-7-13 0-19zM-15-12c9 0 13 5 14 12-9 0-14-4-14-12zM15-12c-9 0-13 5-14 12 9 0 14-4 14-12z" fill="#fde68a" />
        <text y="11" textAnchor="middle" fontSize="7.600" fontWeight="800" fill="#fff" letterSpacing=".2">GULMOHAR</text>
        <text y="19" textAnchor="middle" fontSize="5" fill="#fde68a" letterSpacing="1">HANDMADE</text>
      </g>
    );
    return (
      <>
        <rect width="400" height="300" fill="#fbe3d3" /><rect y="226" width="400" height="74" fill="#f3cdb3" />
        <Shadow cx={120} cy={250} rx={92} />
        <path d="M36 112h160v136H36z" fill="#c68f5c" /><path d="M36 112l16-24h130l14 24z" fill="#dba975" /><path d="M106 88h22v60h-22z" fill="#e9c79f" opacity=".75" />
        <Badge x={117} y={184} s={1.25} />
        <Shadow cx={252} cy={252} rx={46} ry={7} />
        <rect x="214" y="134" width="76" height="118" rx="12" fill="#fff" opacity=".65" /><rect x="219" y="162" width="66" height="85" rx="8" fill="#d97706" />
        <rect x="219" y="118" width="66" height="20" rx="4" fill="#3f2a1d" /><Badge x={252} y={202} s={0.82} bg="#14532d" />
        <g transform="rotate(8 340 90)">
          <rect x="292" y="24" width="92" height="132" rx="4" fill={INK} opacity=".14" transform="translate(3 6)" /><rect x="292" y="24" width="92" height="132" rx="4" fill="#fffaf5" />
          {[0, 1].map(c => [0, 1, 2].map(r => <Badge key={`${c}${r}`} x={316 + c * 44} y={48 + r * 42} s={0.54} bg={['#7c1d3f', '#14532d', '#b45309'][(c + r) % 3]} />))}
        </g>
      </>
    );
  },
  NAME_STICKER: () => {
    const Label = ({ x, y, s = 1, c = '#2563eb', name = 'Anaya Sharma', sub = 'English', icon }) => (
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <rect width="136" height="74" rx="9" fill="#fff" /><path d="M9 0h118a9 9 0 0 1 9 9v10H0V9a9 9 0 0 1 9-9z" fill={c} />
        <text x="68" y="13.500" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">Sunrise Public School</text>
        <circle cx="25" cy="47" r="17" fill="#fef3c7" />
        {icon === 'star' ? <Star x={25} y={47} r={13} /> : (
          <g transform="translate(25 47) rotate(35)"><path d="M0-14c6 5 6 14 4 20h-8c-2-6-2-15 4-20z" fill="#f43f5e" /><circle cy="-4" r="2.600" fill="#fff" /><path d="M-4 1l-4 7 5-2zM4 1l4 7-5-2z" fill="#9f1239" /><path d="M-2 7h4l-2 7z" fill="#f59e0b" /></g>
        )}
        <text x="49" y="38" fontSize="11" fontWeight="800" fill="#111827">{name}</text>
        <text x="49" y="51" fontSize="8.500" fill="#475569">Class 4-B · Roll 12</text><text x="49" y="63" fontSize="8.500" fill="#475569">Subject: {sub}</text>
      </g>
    );
    return (
      <>
        <rect width="400" height="300" fill="#dff3fb" /><circle cx="330" cy="50" r="100" fill="#c8e9f7" />
        <g transform="rotate(5 300 170)">
          <rect x="226" y="58" width="146" height="204" rx="4" fill={INK} opacity=".13" transform="translate(4 7)" /><rect x="226" y="58" width="146" height="204" rx="4" fill="#f1f5f9" />
          {[['#2563eb', 'Maths'], ['#db2777', 'Hindi', 'star'], ['#16a34a', 'Science']].map(([c, sub, icon], i) => <Label key={sub} x={236} y={67 + i * 64} s={0.8} c={c} sub={sub} icon={icon} />)}
        </g>
        <g transform="rotate(-6 130 150)">
          <rect x="38" y="36" width="176" height="224" rx="7" fill={INK} opacity=".18" transform="translate(5 8)" />
          <rect x="42" y="40" width="174" height="222" rx="6" fill="#fff" /><rect x="36" y="36" width="176" height="222" rx="7" fill="#f59e0b" />
          <path d="M43 36h13v222H43a7 7 0 0 1-7-7V43a7 7 0 0 1 7-7z" fill="#b45309" />
          <text x="134" y="78" textAnchor="middle" fontSize="19" fontWeight="800" fill="#fff" letterSpacing="2">NOTEBOOK</text>
          <Label x={66} y={104} />
          <path d="M70 216h128M70 230h90" stroke="#fff" strokeOpacity=".5" strokeWidth="4" strokeLinecap="round" />
        </g>
      </>
    );
  },
  OTHER: () => (
    <>
      <rect width="400" height="300" fill="#ece9f1" /><circle cx="200" cy="150" r="118" fill="#dfd9e8" />
      {[[-16, 82, '#dc2626', 'PDF'], [14, 238, '#2563eb', 'JPG']].map(([r, x, c, t]) => (
        <g key={t} transform={`rotate(${r} ${x + 40} 140)`}>
          <rect x={x} y="76" width="84" height="112" rx="7" fill={INK} opacity=".14" transform="translate(3 7)" />
          <path d={`M${x + 7} 76h53l24 24v81a7 7 0 0 1-7 7H${x + 7}a7 7 0 0 1-7-7V83a7 7 0 0 1 7-7z`} fill="#fff" /><path d={`M${x + 60} 76v17a7 7 0 0 0 7 7h17z`} fill="#d5cede" />
          {[116, 127].map((y, i) => <rect key={y} x={x + 14} y={y} width={i ? 38 : 54} height="5" rx="2.500" fill="#e4dfeb" />)}
          <rect x={x + 14} y="146" width="42" height="21" rx="5" fill={c} /><text x={x + 35} y="161" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff">{t}</text>
        </g>
      ))}
      <circle cx="200" cy="168" r="52" fill="#7c1d3f" /><path d="M200 192v-44M181 165l19-19 19 19" stroke="#fff" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

export default function PrintMockup({ type, title, viewBox = '0 0 400 300' }) {
  const Scene = SCENES[type] || SCENES.OTHER;
  return (
    <svg className="up-mock" viewBox={viewBox} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}
      preserveAspectRatio={type === 'OTHER' ? 'xMidYMid meet' : 'xMidYMid slice'} fontFamily="var(--font-sans)">
      <Scene />
    </svg>
  );
}
