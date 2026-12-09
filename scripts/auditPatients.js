// scripts/auditPatients.js
// Auditoria de pacientes: lista inconsistências sem modificar o banco
// Uso: node scripts/auditPatients.js <psychologistId>

const mongoose = require('mongoose');
const { Types } = mongoose;
const Patient = require('../src/models/Patient.ts').default;

if (process.argv.length < 3) {
  console.error('Uso: npx ts-node scripts/auditPatients.js <psychologistId|all> [status]');
  process.exit(1);
}

const psychologistId = process.argv[2];
const statusArg = process.argv[3]; // "active", "inactive" ou "all"
const MONGO_URI = process.env.MONGO_URI;

(async () => {
  await mongoose.connect(MONGO_URI);
  console.log('Conectado ao MongoDB');

  let patients;
  if (psychologistId === 'all') {
    // Busca todos os pacientes
    patients = await Patient.find({}).lean();
    console.log(`Total de pacientes encontrados: ${patients.length}`);
      // Lista todos os psychologistId únicos
      patients = await Patient.find({}); // NÃO usar .lean() para descriptografar
      console.log(`Total de pacientes encontrados: ${patients.length}`);
      if (patients.length > 0) {
        console.log('psychologistId dos pacientes encontrados:');
        patients.forEach(p => console.log(`- ${p._id}:`, p.psychologistId, '| typeof:', typeof p.psychologistId));
      }
    const uniquePsychs = new Set();
    patients.forEach(p => {
      if (p.psychologistId) uniquePsychs.add(p.psychologistId.toString());
    });
    console.log('\npsychologistId únicos encontrados:');
    Array.from(uniquePsychs).forEach(id => console.log('-', id));
  } else {
    // Monta query para buscar por ObjectId ou string
    const query = {
      $or: [
        { psychologistId: psychologistId },
        Types.ObjectId.isValid(psychologistId) ? { psychologistId: new Types.ObjectId(psychologistId) } : undefined
      ]
    };
    if (statusArg && statusArg !== 'all') {
      query.status = statusArg;
    }
    // Remove undefined do $or
    query.$or = query.$or.filter(Boolean);

    patients = await Patient.find(query).lean();
    console.log(`Total de pacientes encontrados: ${patients.length}`);
    if (patients.length > 0) {
      console.log('psychologistId dos pacientes encontrados:');
      patients.forEach(p => console.log(`- ${p._id}:`, p.psychologistId, '| typeof:', typeof p.psychologistId));
        console.log('\nIDs, nomes, telefones e emails descriptografados:');
        patients.forEach(p => {
          console.log(`- ${p._id}: nome: ${p.name} | telefone: ${p.phone} | email: ${p.email} | status: ${p.status}`);
        });
    }
  }

  // 1. Pacientes com status inválido
  const validStatus = ['active', 'inactive'];
  const invalidStatus = patients.filter(p => !validStatus.includes(p.status));
  if (invalidStatus.length) {
    console.log('\nPacientes com status inválido:');
    invalidStatus.forEach(p => console.log(`- ${p._id}: ${p.name} | status: ${p.status}`));
  } else {
    console.log('Todos os pacientes têm status válido.');
  }

  // 2. Pacientes sem nome ou campos obrigatórios
  const missingFields = patients.filter(p => !p.name || !p.status || !p.psychologistId);
  if (missingFields.length) {
    console.log('\nPacientes com campos obrigatórios ausentes:');
    missingFields.forEach(p => console.log(`- ${p._id}: ${p.name} | status: ${p.status} | psychologistId: ${p.psychologistId}`));
  } else {
    console.log('Todos os pacientes têm campos obrigatórios preenchidos.');
  }

  // 3. Possíveis duplicidades (mesmo nome e email)
  const seen = {};
  const duplicates = [];
  for (const p of patients) {
    const key = `${(p.name||'').toLowerCase()}|${(p.email||'').toLowerCase()}`;
    if (seen[key]) {
      duplicates.push([seen[key], p]);
    } else {
      seen[key] = p;
    }
  }
  if (duplicates.length) {
    console.log('\nPossíveis duplicidades (nome + email):');
    duplicates.forEach(([a, b]) => {
      console.log(`- ${a._id}: ${a.name} <${a.email}>`);
      console.log(`  ${b._id}: ${b.name} <${b.email}>`);
    });
  } else {
    console.log('Nenhuma duplicidade de nome+email encontrada.');
  }

  // 4. Resumo por status
  const byStatus = patients.reduce((acc, p) => {
    acc[p.status] = (acc[p.status] || 0) + 1;
    return acc;
  }, {});
  console.log('\nResumo por status:', byStatus);

  // 5. Listar IDs de todos os pacientes
  console.log('\nIDs de todos os pacientes:');
  patients.forEach(p => console.log(`- ${p._id}: ${p.name} | status: ${p.status}`));

  await mongoose.disconnect();
  console.log('\nAuditoria concluída. Nenhum dado foi alterado.');
})();
