// scripts/deletePatientByName.ts
// Deleta paciente(s) pelo nome exato informado (atenção: operação destrutiva!)
// Uso: npx ts-node scripts/deletePatientByName.ts "Nome do Paciente"

import mongoose from 'mongoose';
import Patient from '../src/models/Patient';

if (process.argv.length < 3) {
  console.error('Uso: npx ts-node scripts/deletePatientByName.ts "Nome do Paciente"');
  process.exit(1);
}

const patientName = process.argv[2];
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/psicologia';

(async () => {
  await mongoose.connect(MONGO_URI);
  console.log('Conectado ao MongoDB');

  const found = await Patient.find({ name: patientName });
  if (found.length === 0) {
    console.log('Nenhum paciente encontrado com esse nome.');
    process.exit(0);
  }
  console.log(`Encontrado(s) ${found.length} paciente(s):`);
  found.forEach(p => console.log(`- ${p._id}: ${p.name}`));

  // Confirmação manual
  const readline = require('readline').createInterface({ input: process.stdin, output: process.stdout });
  readline.question('Deseja realmente deletar todos esses pacientes? (s/N): ', async (answer: string) => {
    if (answer.trim().toLowerCase() === 's') {
      const ids = found.map(p => p._id);
      const result = await Patient.deleteMany({ _id: { $in: ids } });
      console.log(`Deletado(s) ${result.deletedCount} paciente(s).`);
    } else {
      console.log('Operação cancelada. Nenhum paciente foi deletado.');
    }
    readline.close();
    await mongoose.disconnect();
  });
})();
