/* Reference notes: short summaries written from the linked pages, read on 22 Dec 2026.
   They have NOT been reviewed by a pharmacist. Get that review before real-world use. */
const ML = id => `https://medlineplus.gov/druginfo/meds/${id}.html`;
const REFERENCES = {
  paracetamol: { name: "Paracetamol (acetaminophen)", source: "MedlinePlus", url: ML("a681004"), revised: "15 Oct 2025",
    uses: "Relief of mild to moderate pain, and lowering fever.",
    warnings: ["Too much can seriously damage the liver.", "Do not take two products that both contain paracetamol.", "Tell a doctor if you have liver disease, drink alcohol regularly, are pregnant or are breastfeeding."] },
  cetirizine: { name: "Cetirizine", source: "MedlinePlus", url: ML("a623043"), revised: "15 Apr 2026",
    uses: "Relief of allergy symptoms such as sneezing, runny nose and itchy eyes, and of hives.",
    warnings: ["Can cause drowsiness. Take care with driving, and avoid alcohol.", "Tell a doctor about kidney or liver disease, pregnancy or breastfeeding.", "Severe itching can occur after stopping, especially after long use."] },
  pantoprazole: { name: "Pantoprazole", source: "MedlinePlus", url: ML("a601246"), revised: "15 Sep 2026",
    uses: "Reflux disease (GERD) and other conditions where the stomach makes too much acid.",
    warnings: ["Some medicines and iron supplements interact with it.", "Long-term or high-dose use is linked to a higher risk of fractures.", "People aged 65 or over should discuss risks with a doctor."] },
  metformin: { name: "Metformin", source: "MedlinePlus", url: ML("a696005"), revised: "15 Oct 2026",
    uses: "Lowering blood sugar in type 2 diabetes. It is not used for type 1 diabetes.",
    warnings: ["Rarely causes lactic acidosis, which is life-threatening. Kidney disease and heavy drinking raise the risk.", "Get medical help for unusual tiredness, vomiting or fast, deep breathing.", "Tell the doctor before surgery or a scan that uses contrast dye."] },
  amlodipine: { name: "Amlodipine", source: "MedlinePlus", url: ML("a692044"), revised: "15 Sep 2025",
    uses: "High blood pressure, some kinds of angina (chest pain) and coronary artery disease.",
    warnings: ["Do not stop without talking to the doctor, even if you feel well.", "Tell the doctor about heart or liver disease, pregnancy or breastfeeding.", "Get urgent help for worse chest pain, fainting or a pounding heartbeat."] },
  ors: { name: "Oral rehydration salts (ORS)", source: "MSF Essential Drugs guide", url: "https://medicalguidelines.msf.org/en/viewport/EssDr/english/oral-rehydration-salts-ors-16684387.html", revised: "Oct 2024",
    uses: "Preventing and treating dehydration caused by acute diarrhoea.",
    warnings: ["Mix exactly as the sachet says.", "If vomiting, pause for 10 minutes, then continue in small, frequent sips.", "Signs of severe dehydration need medical care at once."] }
};

function sampleData() {
  const m = offset => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
  const med = (id, name, ref, strength, form, qty, unit, low, expiry, location, rx, forWhom) =>
    ({ id, name, ref, strength, form, qty, unit, low, expiry, location, rx, forWhom, notes: "", photo: "" });
  return {
    sample: true,
    locations: ["Kitchen cabinet", "Bedroom drawer", "Fridge door", "Travel pouch"],
    members: [{ id: 1, name: "Asha", role: "edit" }, { id: 2, name: "Ravi", role: "edit" }, { id: 3, name: "Meera", role: "view" }],
    me: 1,
    meds: [
      med(1, "Dolo 650", "paracetamol", "650 mg", "Tablet", 12, "tablets", 5, m(9), "Kitchen cabinet", false, "Everyone"),
      med(2, "Crocin", "paracetamol", "500 mg", "Tablet", 6, "tablets", 4, m(14), "Travel pouch", false, "Everyone"),
      med(3, "ORS sachets", "ors", "21.8 g", "Sachet", 2, "sachets", 4, m(11), "Kitchen cabinet", false, "Everyone"),
      med(4, "Cetzine", "cetirizine", "10 mg", "Tablet", 8, "tablets", 4, m(1), "Bedroom drawer", false, "Ravi"),
      med(5, "Pan 40", "pantoprazole", "40 mg", "Tablet", 10, "tablets", 5, m(-2), "Bedroom drawer", true, "Asha"),
      med(6, "Glycomet 500", "metformin", "500 mg", "Tablet", 4, "tablets", 10, m(16), "Bedroom drawer", true, "Dadaji"),
      med(7, "Amlong 5", "amlodipine", "5 mg", "Tablet", 24, "tablets", 7, m(12), "Bedroom drawer", true, "Dadaji")
    ],
    checks: {},
    log: []
  };
}
