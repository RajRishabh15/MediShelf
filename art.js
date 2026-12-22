/* Drawings of packs and storage places. All original, built with HTML and inline SVG. */
const capOf = m => Math.max(+m.pack || 0, Math.ceil(m.qty / 10) * 10, 10);

function packArt(m) {
  const cap = capOf(m), level = Math.max(0, Math.min(1, m.qty / cap));
  if (m.photo) return `<span class="art photo"><img src="${esc(m.photo)}" alt="" draggable="false"></span>`;
  if (m.form === "Tablet" || m.form === "Capsule") {
    const n = Math.min(cap, 10), full = Math.ceil(level * n);
    return `<span class="art"><span class="strip ${m.form === "Capsule" ? "caps" : ""}">${Array.from({ length: n }, (_, i) => `<i class="${i < full ? "" : "gone"}"></i>`).join("")}</span></span>`;
  }
  if (m.form === "Syrup" || m.form === "Drops")
    return `<span class="art"><span class="bottle ${m.form === "Drops" ? "small" : ""}"><b></b><span><i style="height:${level * 100}%"></i></span></span></span>`;
  if (m.form === "Sachet") {
    const n = Math.min(3, m.qty);
    return `<span class="art"><span class="sachets">${n ? Array.from({ length: n }, () => "<i></i>").join("") : '<i class="gone"></i>'}</span></span>`;
  }
  if (m.form === "Ointment") return `<span class="art"><span class="tube"><b></b></span></span>`;
  return `<span class="art"><span class="boxy"></span></span>`;
}

function placeArt(name) {
  const n = name.toLowerCase(), svg = body => `<svg viewBox="0 0 80 80" aria-hidden="true">${body}</svg>`;
  if (/fridge|refrigerator|cooler/.test(n)) return svg('<rect x="20" y="6" width="40" height="68" rx="6" fill="#dbe9f0"/><path d="M20 32h40M27 17v8M27 40v14"/>');
  if (/drawer|bedside/.test(n)) return svg('<rect x="10" y="18" width="60" height="50" rx="3" fill="#c78d58"/><path d="M10 35h60M10 51h60M34 27h12M34 43h12M34 60h12M17 68v6M63 68v6"/>');
  if (/pouch|bag|travel|purse|kit/.test(n)) return svg('<path d="M12 30h56l-5 38a5 5 0 01-5 4H22a5 5 0 01-5-4z" fill="#3f8f76"/><path d="M28 30v-8a12 10 0 0124 0v8M18 42h44"/><path d="M40 49v14M33 56h14" stroke="#fff" stroke-width="5"/>');
  if (/bath|washroom|sink/.test(n)) return svg('<rect x="18" y="10" width="44" height="46" rx="4" fill="#d9eef2"/><path d="M40 10v46M30 24l12-8M14 66h52M30 56v10M50 56v10"/>');
  if (/cabinet|cupboard|almirah|kitchen/.test(n)) return svg('<rect x="14" y="10" width="52" height="58" rx="3" fill="#b9784a"/><path d="M40 10v58M33 36v10M47 36v10M20 68v7M60 68v7"/>');
  return svg('<path d="M10 34h60M10 62h60" stroke-width="6" stroke="#9c6b3f"/><rect x="18" y="14" width="14" height="17" fill="#fff"/><rect x="38" y="20" width="22" height="11" fill="#dcefe7"/><rect x="24" y="44" width="30" height="15" fill="#fff0cc"/>');
}
