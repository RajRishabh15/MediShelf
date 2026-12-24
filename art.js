/* Original vector pack art & minimalist UI icons for MediShelf. */
const capOf = m => Math.max(+m.pack || 0, Math.ceil(m.qty / 10) * 10, 10);

function packArt(m) {
  if (m.photo) return `<span class="art photo"><img src="${esc(m.photo)}" alt="" draggable="false"></span>`;
  const cap = capOf(m), level = Math.max(0, Math.min(1, m.qty / cap));
  const expShort = m.expiry && /^\d{4}-\d{2}$/.test(m.expiry) ? `${m.expiry.slice(5)}/${m.expiry.slice(2, 4)}` : "";

  if (m.form === "Tablet" || m.form === "Capsule") {
    const isCap = m.form === "Capsule";
    const n = cap <= 30 ? cap : 15;
    const cols = n <= 15 ? 5 : 6, rows = Math.ceil(n / cols);
    const rx = cols === 5 ? 18 : 15, x0 = cols === 5 ? 25 : 22;
    const ry = rows <= 2 ? 24 : rows === 3 ? 18 : rows === 4 ? 14 : 11.2;
    const y0 = rows <= 2 ? 32 : rows === 3 ? 28 : 25;
    const pillR = rows <= 2 ? 6.2 : rows === 3 ? 5.2 : rows === 4 ? 4.5 : 3.9;
    const cw = rows <= 2 ? 12 : rows === 3 ? 10.5 : 9, ch = rows <= 2 ? 8 : rows === 3 ? 7 : 5.8;
    const targetFull = cap <= 30 ? Math.max(0, Math.min(n, m.qty)) : n;
    const emptySet = new Set((Array.isArray(m.holes) ? m.holes : []).filter(i => Number.isInteger(i) && i >= 0 && i < n));
    for (let i = n - 1; i >= 0 && n - emptySet.size > targetFull; i--) emptySet.add(i);
    for (const i of [...emptySet]) { if (n - emptySet.size >= targetFull) break; emptySet.delete(i); }

    const rxBar = m.rx ? '<rect x="10" y="14" width="5" height="62" rx="1.5" fill="#c81e2b"/>' : "";
    const pockets = Array.from({ length: n }, (_, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const cx = x0 + col * rx, cy = y0 + row * ry, intact = !emptySet.has(i);
      if (isCap) {
        return intact
          ? `<g><rect x="${cx - cw / 2}" y="${cy - ch / 2}" width="${cw}" height="${ch}" rx="${ch / 2}" fill="#d97706"/><rect x="${cx}" y="${cy - ch / 2}" width="${cw / 2}" height="${ch}" rx="${ch / 2}" fill="#fef3c7" stroke="#b45309" stroke-width=".6"/></g>`
          : `<rect x="${cx - cw / 2}" y="${cy - ch / 2}" width="${cw}" height="${ch}" rx="${ch / 2}" fill="#9ca3af" opacity=".55"/>`;
      }
      return intact
        ? `<circle cx="${cx}" cy="${cy}" r="${pillR}" fill="#ffffff" stroke="#b8c4c0" stroke-width="1"/><circle cx="${cx - pillR * .24}" cy="${cy - pillR * .24}" r="${(pillR * .32).toFixed(1)}" fill="#f3f4f6"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${(pillR * .88).toFixed(1)}" fill="#94a3b8" opacity=".45" stroke="#64748b" stroke-width=".7" stroke-dasharray="2 1.5"/>`;
    }).join("");
    return `<span class="art"><svg class="pack-svg" viewBox="0 0 120 90" aria-hidden="true">
      <defs><linearGradient id="foil" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f1f5f4"/><stop offset="55%" stop-color="#e2e8e6"/><stop offset="100%" stop-color="#cfd8d5"/></linearGradient></defs>
      <rect x="8" y="10" width="104" height="70" rx="6" fill="url(#foil)" stroke="#a3b1ad" stroke-width="1.3"/>
      ${rxBar}
      <line x1="16" y1="18" x2="104" y2="18" stroke="#cbd5d1" stroke-width=".8" stroke-dasharray="2 2"/>
      ${pockets}
      ${cap > 30 ? `<rect x="78" y="64" width="30" height="12" rx="6" fill="#165448"/><text x="93" y="72.5" text-anchor="middle" font-size="6.8" font-weight="800" font-family="monospace" fill="#ffffff">&times;${m.qty}</text>` : (expShort ? `<text x="106" y="74" text-anchor="end" font-size="6.5" font-weight="700" font-family="monospace" fill="#475569">EXP ${expShort}</text>` : "")}
    </svg></span>`;
  }

  if (m.form === "Drops") {
    const fillH = Math.round(28 * level);
    return `<span class="art"><svg class="pack-svg" viewBox="0 0 90 90" aria-hidden="true">
      <path d="M40 12h10l3 14H37z" fill="#e2e8f0" stroke="#475569" stroke-width="1.4"/>
      <rect x="33" y="25" width="24" height="7" rx="2" fill="#0f766e"/>
      <rect x="29" y="32" width="32" height="46" rx="7" fill="#ffffff" stroke="#64748b" stroke-width="1.4"/>
      <rect x="31" y="${76 - fillH}" width="28" height="${fillH}" rx="4" fill="#d1fae5"/>
      <rect x="32" y="42" width="26" height="22" rx="2" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
      <circle cx="45" cy="51" r="4" fill="#0b6b4f" opacity=".2"/><path d="M45 47c2.5 3 2.5 6 0 8-2.5-2-2.5-5 0-8z" fill="#0b6b4f"/>
      ${m.opened ? '<rect x="36" y="58" width="18" height="5" rx="1.5" fill="#fef3c7"/><text x="45" y="62" text-anchor="middle" font-size="4.3" font-weight="800" fill="#92400e">28D</text>' : ""}
    </svg></span>`;
  }

  if (m.form === "Syrup") {
    const fillH = Math.round(36 * level);
    return `<span class="art"><svg class="pack-svg" viewBox="0 0 96 90" aria-hidden="true">
      <rect x="34" y="10" width="20" height="10" rx="2" fill="#132a22"/>
      <path d="M36 20h16l7 10v48a5 5 0 0 1-5 5H34a5 5 0 0 1-5-5V30z" fill="#fef3c7" stroke="#78350f" stroke-width="1.4"/>
      <rect x="31" y="${79 - fillH}" width="26" height="${fillH}" rx="3" fill="#b45309" opacity=".78"/>
      <rect x="31" y="38" width="26" height="26" rx="2" fill="#ffffff" stroke="#d97706" stroke-width=".9"/>
      ${m.rx ? '<rect x="31" y="38" width="3.5" height="26" fill="#c81e2b"/>' : ""}
      <text x="45" y="50" text-anchor="middle" font-size="6" font-weight="800" fill="#132a22">SYRUP</text>
      <path d="M65 65h16l-2 17h-12z" fill="#f1f5f9" stroke="#64748b" stroke-width="1.2"/>
    </svg></span>`;
  }

  if (m.form === "Sachet") {
    const n = Math.min(2, Math.max(1, m.qty)), faded = m.qty <= 0 ? ' opacity=".35"' : "";
    return `<span class="art"><svg class="pack-svg" viewBox="0 0 100 90" aria-hidden="true"${faded}>
      ${n > 1 ? '<rect x="28" y="12" width="48" height="62" rx="4" fill="#fff7ed" stroke="#c2410c" stroke-width="1.2" transform="rotate(6 52 43)"/>' : ""}
      <rect x="22" y="15" width="48" height="62" rx="4" fill="#ffffff" stroke="#c2410c" stroke-width="1.4"/>
      <rect x="22" y="15" width="48" height="14" rx="3" fill="#ea580c"/>
      <rect x="22" y="65" width="48" height="12" rx="3" fill="#ea580c"/>
      <text x="46" y="48" text-anchor="middle" font-size="11" font-weight="800" fill="#9a3412">ORS</text>
      <line x1="28" y1="55" x2="64" y2="55" stroke="#fed7aa" stroke-width="1.6"/>
    </svg></span>`;
  }

  if (m.form === "Ointment") {
    return `<span class="art"><svg class="pack-svg" viewBox="0 0 96 90" aria-hidden="true">
      <rect x="38" y="10" width="20" height="8" rx="1.5" fill="#132a22"/>
      <path d="M35 18h26l4 52H31z" fill="#f8fafc" stroke="#0b6b4f" stroke-width="1.4"/>
      <rect x="29" y="70" width="38" height="8" rx="1.5" fill="#0b6b4f"/>
      <rect x="36" y="34" width="24" height="18" rx="2" fill="#dceee6"/>
      <path d="M48 38v10M43 43h10" stroke="#0b6b4f" stroke-width="2" stroke-linecap="round"/>
    </svg></span>`;
  }

  return `<span class="art"><svg class="pack-svg" viewBox="0 0 100 90" aria-hidden="true">
    <rect x="20" y="16" width="60" height="58" rx="5" fill="#ffffff" stroke="#0b6b4f" stroke-width="1.5"/>
    <rect x="20" y="16" width="60" height="14" rx="4" fill="#0b6b4f"/>
    ${m.rx ? '<rect x="20" y="30" width="5" height="44" fill="#c81e2b"/>' : ""}
    <path d="M50 42v16M42 50h16" stroke="#0b6b4f" stroke-width="2.6" stroke-linecap="round"/>
    ${expShort ? `<text x="73" y="68" text-anchor="end" font-size="6" font-family="monospace" fill="#475569">${expShort}</text>` : ""}
  </svg></span>`;
}

function placeArt(name) {
  const n = name.toLowerCase(), svg = body => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  if (/fridge|refrigerator|cooler/.test(n)) return svg('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 10h14M15 6v2M15 14v3"/>');
  if (/drawer|bedside/.test(n)) return svg('<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 11h18M10 7.5h4M10 14.5h4M6 18v2M18 18v2"/>');
  if (/pouch|bag|travel|purse|kit/.test(n)) return svg('<path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M12 11v6M9 14h6"/>');
  if (/bath|washroom|sink/.test(n)) return svg('<rect x="4" y="3" width="16" height="13" rx="2"/><path d="M12 3v13M7 21h10M12 16v5"/>');
  if (/cabinet|cupboard|almirah|kitchen/.test(n)) return svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 3v18M9 10v4M15 10v4"/>');
  return svg('<path d="M3 7h18M3 15h18M6 3v18M18 3v18"/>');
}