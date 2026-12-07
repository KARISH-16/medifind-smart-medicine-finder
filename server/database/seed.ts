import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { Pool } from 'pg';

interface MedicineSeed {
  id: string;
  name: string;
  brandName: string;
  genericName: string;
  composition: string;
  strength: string;
  form: string;
  manufacturer: string;
  prescriptionRequired: number;
  standardMrp: number;
  category: string;
  description: string;
  storageInstructions: string;
}

const REFERENCE_MEDICINES: MedicineSeed[] = [
  {
    id: 'med-dolo-650',
    name: 'Dolo 650',
    brandName: 'Dolo 650',
    genericName: 'Paracetamol',
    composition: 'Paracetamol IP 650 mg',
    strength: '650 mg',
    form: 'tablet',
    manufacturer: 'Micro Labs Ltd',
    prescriptionRequired: 0,
    standardMrp: 34.0,
    category: 'Analgesics & Antipyretics',
    description: 'Relief from fever, headache, body ache, and mild to moderate pain.',
    storageInstructions: 'Store below 30°C in a dry place.',
  },
  {
    id: 'med-paracetamol-500',
    name: 'Paracetamol 500 mg',
    brandName: 'Calpol 500',
    genericName: 'Paracetamol',
    composition: 'Paracetamol IP 500 mg',
    strength: '500 mg',
    form: 'tablet',
    manufacturer: 'GlaxoSmithKline Pharmaceuticals Ltd',
    prescriptionRequired: 0,
    standardMrp: 20.5,
    category: 'Analgesics & Antipyretics',
    description: 'Fever reducer and mild pain reliever for adults and adolescents.',
    storageInstructions: 'Protect from moisture and direct sunlight.',
  },
  {
    id: 'med-crocin-advance',
    name: 'Crocin Advance',
    brandName: 'Crocin Advance 500 mg',
    genericName: 'Paracetamol (Fast Acting)',
    composition: 'Paracetamol IP 500 mg with Optizorb Technology',
    strength: '500 mg',
    form: 'tablet',
    manufacturer: 'GlaxoSmithKline Asia Pvt Ltd',
    prescriptionRequired: 0,
    standardMrp: 25.0,
    category: 'Analgesics & Antipyretics',
    description: 'Rapid absorption paracetamol tablet for quick headache and fever relief.',
    storageInstructions: 'Store in cool and dry place.',
  },
  {
    id: 'med-cetirizine-10',
    name: 'Cetirizine 10 mg',
    brandName: 'Cetzine',
    genericName: 'Cetirizine Dihydrochloride',
    composition: 'Cetirizine Hydrochloride IP 10 mg',
    strength: '10 mg',
    form: 'tablet',
    manufacturer: "Dr. Reddy's Laboratories",
    prescriptionRequired: 0,
    standardMrp: 22.0,
    category: 'Antihistamines / Anti-Allergy',
    description: 'Used to treat allergic symptoms such as runny nose, sneezing, itching, and hives.',
    storageInstructions: 'Store below 25°C.',
  },
  {
    id: 'med-azithromycin-500',
    name: 'Azithromycin 500 mg',
    brandName: 'Azithral 500',
    genericName: 'Azithromycin',
    composition: 'Azithromycin IP 500 mg (as Dihydrate)',
    strength: '500 mg',
    form: 'tablet',
    manufacturer: 'Alembic Pharmaceuticals Ltd',
    prescriptionRequired: 1,
    standardMrp: 132.0,
    category: 'Antibiotics (Macrolide)',
    description: 'Broad-spectrum antibiotic prescribed for respiratory and skin bacterial infections.',
    storageInstructions: 'Store in a cool dry place away from light.',
  },
  {
    id: 'med-pantoprazole-40',
    name: 'Pantoprazole 40 mg',
    brandName: 'Pan 40',
    genericName: 'Pantoprazole Sodium',
    composition: 'Pantoprazole Gastro-resistant IP 40 mg',
    strength: '40 mg',
    form: 'tablet',
    manufacturer: 'Alkem Laboratories Ltd',
    prescriptionRequired: 1,
    standardMrp: 155.0,
    category: 'Antacids & Gastrointestinal (PPI)',
    description: 'Proton pump inhibitor reducing stomach acid for GERD, gastritis, and ulcers.',
    storageInstructions: 'Keep in blister strip until consumption.',
  },
  {
    id: 'med-metformin-500',
    name: 'Metformin 500 mg',
    brandName: 'Glycomet 500',
    genericName: 'Metformin Hydrochloride',
    composition: 'Metformin Hydrochloride IP 500 mg (Prolonged Release)',
    strength: '500 mg',
    form: 'tablet',
    manufacturer: 'USV Pvt Ltd',
    prescriptionRequired: 1,
    standardMrp: 38.0,
    category: 'Anti-Diabetic',
    description: 'First-line medication for the treatment of type 2 diabetes mellitus.',
    storageInstructions: 'Store protected from light and moisture.',
  },
  {
    id: 'med-amoxicillin-500',
    name: 'Amoxicillin 500 mg',
    brandName: 'Novamox 500',
    genericName: 'Amoxicillin Trihydrate',
    composition: 'Amoxicillin Trihydrate IP equivalent to Amoxicillin 500 mg',
    strength: '500 mg',
    form: 'capsule',
    manufacturer: 'Cipla Ltd',
    prescriptionRequired: 1,
    standardMrp: 110.0,
    category: 'Antibiotics (Penicillin)',
    description: 'Antibiotic used to treat bacterial infections including chest and ear.',
    storageInstructions: 'Store below 25°C.',
  },
  {
    id: 'med-electral-ors',
    name: 'Electral ORS',
    brandName: 'Electral Sachet',
    genericName: 'Oral Rehydration Salts IP (WHO Formula)',
    composition: 'Sodium Chloride 2.6g, Potassium Chloride 1.5g, Sodium Citrate 2.9g, Dextrose 13.5g',
    strength: '21.8 g Sachet',
    form: 'sachet',
    manufacturer: 'FDC Ltd',
    prescriptionRequired: 0,
    standardMrp: 23.5,
    category: 'Electrolytes & Rehydration',
    description: 'Restores vital body fluids and electrolytes lost due to dehydration or diarrhoea.',
    storageInstructions: 'Store in airtight container after opening.',
  },
  {
    id: 'med-neurobion-forte',
    name: 'Neurobion Forte',
    brandName: 'Neurobion Forte',
    genericName: 'Vitamin B-Complex with B12',
    composition: 'Thiamine 10mg, Riboflavin 10mg, Pyridoxine 3mg, Cyanocobalamin 15mcg',
    strength: 'Multivitamin',
    form: 'tablet',
    manufacturer: 'Procter & Gamble Health Ltd',
    prescriptionRequired: 0,
    standardMrp: 42.0,
    category: 'Vitamins & Minerals',
    description: 'Supports nerve health and replenishes essential Vitamin B complex deficiencies.',
    storageInstructions: 'Store in cool dry place below 25°C.',
  },
  {
    id: 'med-telmisartan-40',
    name: 'Telmisartan 40 mg',
    brandName: 'Telma 40',
    genericName: 'Telmisartan',
    composition: 'Telmisartan IP 40 mg',
    strength: '40 mg',
    form: 'tablet',
    manufacturer: 'Glenmark Pharmaceuticals',
    prescriptionRequired: 1,
    standardMrp: 98.0,
    category: 'Cardiovascular / Antihypertensive',
    description: 'Angiotensin receptor blocker used to manage high blood pressure.',
    storageInstructions: 'Store protected from moisture.',
  },
  {
    id: 'med-montair-lc',
    name: 'Montair LC',
    brandName: 'Montair LC',
    genericName: 'Montelukast + Levocetirizine',
    composition: 'Montelukast Sodium IP 10 mg + Levocetirizine Dihydrochloride IP 5 mg',
    strength: '10 mg + 5 mg',
    form: 'tablet',
    manufacturer: 'Cipla Ltd',
    prescriptionRequired: 1,
    standardMrp: 198.0,
    category: 'Respiratory / Anti-Asthma',
    description: 'Combination medication for allergic rhinitis and chronic bronchospasm.',
    storageInstructions: 'Store below 30°C.',
  },
  {
    id: 'med-ascoril-d',
    name: 'Ascoril D Plus Cough Syrup',
    brandName: 'Ascoril D Plus',
    genericName: 'Dextromethorphan + Phenylephrine + Chlorpheniramine',
    composition: 'Dextromethorphan 10mg, Phenylephrine 5mg, CPM 2mg per 5ml',
    strength: '100 ml',
    form: 'syrup',
    manufacturer: 'Glenmark Pharmaceuticals',
    prescriptionRequired: 1,
    standardMrp: 125.0,
    category: 'Cough & Cold Formulations',
    description: 'Relief of dry irritating cough, nasal congestion, and allergic throat irritation.',
    storageInstructions: 'Keep tightly closed. Do not freeze.',
  },
  {
    id: 'med-betadine-10',
    name: 'Betadine 10% Ointment',
    brandName: 'Betadine Microbicidal Ointment',
    genericName: 'Povidone Iodine IP 10% w/w',
    composition: 'Povidone Iodine IP 10% w/w (Available Iodine 1% w/w)',
    strength: '20 g Tube',
    form: 'ointment',
    manufacturer: 'Win-Medicare Pvt Ltd',
    prescriptionRequired: 0,
    standardMrp: 72.0,
    category: 'Antiseptics & Wound Care',
    description: 'Topical microbicide for minor cuts, burns, scrapes, and skin infections.',
    storageInstructions: 'Store at room temperature.',
  },
  {
    id: 'med-lantus-insulin',
    name: 'Lantus SoloStar Pen (Insulin Glargine)',
    brandName: 'Lantus 100 IU/ml',
    genericName: 'Insulin Glargine',
    composition: 'Recombinant human insulin analog 100 IU per ml',
    strength: '100 IU/ml (3 ml Pre-filled Pen)',
    form: 'injection',
    manufacturer: 'Sanofi India Ltd',
    prescriptionRequired: 1,
    standardMrp: 795.0,
    category: 'Anti-Diabetic / Biologicals',
    description: 'Long-acting basal insulin analog for diabetes mellitus management.',
    storageInstructions: 'Store in refrigerator at 2°C to 8°C. Do not freeze.',
  },
];

export async function seedDatabase(db: Pool): Promise<void> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    for (const m of REFERENCE_MEDICINES) {
      await client.query(
        `INSERT INTO medicines (
          id, name, brand_name, generic_name, composition, strength, form,
          manufacturer, prescription_required, standard_mrp, category, description,
          storage_instructions
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          brand_name = EXCLUDED.brand_name,
          generic_name = EXCLUDED.generic_name,
          composition = EXCLUDED.composition,
          strength = EXCLUDED.strength,
          form = EXCLUDED.form,
          manufacturer = EXCLUDED.manufacturer,
          prescription_required = EXCLUDED.prescription_required,
          standard_mrp = EXCLUDED.standard_mrp,
          category = EXCLUDED.category,
          description = EXCLUDED.description,
          storage_instructions = EXCLUDED.storage_instructions,
          updated_at = to_char(clock_timestamp() AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
        [
          m.id, m.name, m.brandName, m.genericName, m.composition, m.strength,
          m.form, m.manufacturer, m.prescriptionRequired, m.standardMrp,
          m.category, m.description, m.storageInstructions,
        ]
      );
    }

  const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envAdminEmail && envAdminPassword) {
    const existing = await client.query(
      'SELECT id, role FROM users WHERE LOWER(email) = $1',
      [envAdminEmail]
    );
    const hash = await bcrypt.hash(envAdminPassword, 12);

    if (existing.rowCount === 0) {
      const userId = crypto.randomUUID();
      const adminId = crypto.randomUUID();
      await client.query(
        `INSERT INTO users (id,name,email,phone,password_hash,role,state,district,locality)
         VALUES ($1,$2,$3,$4,$5,'admin','Tamil Nadu','Chennai','Anna Nagar')`,
        [userId, 'State Drug Administrator', envAdminEmail, '+919840000001', hash]
      );
      await client.query(
        `INSERT INTO admin_users (id,user_id,email,permissions)
         VALUES ($1,$2,$3,'full_oversight')
         ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email`,
        [adminId, userId, envAdminEmail]
      );
    } else if (existing.rows[0].role === 'admin') {
      await client.query(
        `UPDATE users SET password_hash=$1,
          updated_at=to_char(clock_timestamp() AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
         WHERE id=$2`,
        [hash, existing.rows[0].id]
      );
    }
  }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
