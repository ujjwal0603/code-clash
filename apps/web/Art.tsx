const sprite = [
  '   ##          ##   ',
  '   #o#        #o#   ',
  '    #o########o#    ',
  '  ###oooooooooo###  ',
  ' #ooowwoooooooooss# ',
  ' #oowoooooooooooss# ',
  '##ooooooooooooooss##',
  '#sooo####oo####ooss#',
  '#sooowww#oo#wwwooss#',
  ' #soooww#oo#wwooss# ',
  ' #ssooooooooooosss# ',
  '  ##ssooooooosss##  ',
  '    ############    ',
  '    ##   ##   ##    ',
  '  ###    ##    ###  ',
]
const colors: Record<string, string> = { '#': '#151627', o: '#ff673e', w: '#fff9e2', s: '#d23932' }
function Bug() {
  return (
    <g transform="translate(96 49) rotate(-9 80 60)">
      {sprite.map((row, i) =>
        [...row].map((c, x) =>
          c === ' ' ? null : (
            <rect key={x} x={x * 8} y={i * 8} width="8.25" height="8.25" fill={colors[c]} />
          ),
        ),
      )}
    </g>
  )
}
export default function Art() {
  return (
    <svg className="art" aria-hidden viewBox="0 0 360 250" fill="none">
      <defs>
        <pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M0 0h2v2H0z" fill="#191923" opacity=".32" />
        </pattern>
      </defs>
      <circle cx="177" cy="130" r="107" fill="#ffd858" stroke="#171821" strokeWidth="3" />
      <path d="M73 156h208v12H73zm9 20h190v20H82zm30 30h126v25H112z" fill="#5556e7" />
      <path
        d="M0 205h21v-19h22v-21h28v19h17v15h31v21h101v-14h23v-26h26v-18h24v22h19v13h30v49H0z"
        stroke="#171821"
        strokeWidth="3"
        fill="#9b91ff"
      />
      <path
        d="M0 205h21v-19h22v-21h12v35h25v15h30v17h137v-23h22v-21h24v31h49v27H0z"
        fill="url(#dots)"
      />
      <g stroke="#191923" strokeWidth="3" fill="#fff9e6">
        <path d="M9 100V86h15V72h33v13h16v15zM255 64V50h16V38h34v13h13v13z" />
      </g>
      <g fill="#fff9e6">
        {[
          [46, 43],
          [288, 123],
          [220, 17],
          [80, 126],
          [320, 85],
          [58, 150],
          [18, 135],
        ].map(([x, y], i) => (
          <path
            key={x}
            transform={`translate(${x} ${y}) scale(${i < 2 ? 1 : 0.5})`}
            d="M-3-13h6v10h10v6H3v10h-6V3h-10v-6h10z"
          />
        ))}
      </g>
      <ellipse cx="175" cy="201" rx="68" ry="8" fill="#191923" opacity=".6" />
      <g className="mascot">
        <Bug />
      </g>
      <path d="M0 231h342v15H0z" fill="#191923" />
      <path d="M1 225h342v11H1z" stroke="#191923" strokeWidth="3" fill="#a5e99c" />
    </svg>
  )
}
