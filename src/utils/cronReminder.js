// src/utils/cronReminder.js
// Agendamento automático de lembretes de sessão usando node-cron

const cron = require('node-cron');
const { enviarLembrete } = require('./emailService');
const Session = require('../models/Session');
const Patient = require('../models/Patient');
const User = require('../models/User');

// Função para buscar sessões do dia seguinte e enviar lembretes
async function enviarLembretesAgendados() {
  const now = new Date();
  const amanha = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const amanhaStr = amanha.toISOString().split('T')[0];

  // Busca sessões do dia seguinte (exceto canceladas)
  const sessoes = await Session.find({
    date: amanhaStr,
    status: { $ne: 'cancelled' }
  }).lean();

  for (const sessao of sessoes) {
    // Busca paciente
    const paciente = await Patient.findById(sessao.patientId).lean();
    // Busca psicólogo
    const psicologo = await User.findById(sessao.psychologistId).lean();
    if (!paciente || !psicologo) continue;

    // Dados comuns
    const dados = {
      data: amanhaStr.split('-').reverse().join('/'),
      hora: sessao.time,
      psicologo: psicologo.name || 'Profissional',
      linkVideo: sessao.isVideoCall ? sessao.videoCallUrl : undefined
    };

    // Envia para paciente
    await enviarLembrete({
      nome: paciente.name,
      email: paciente.email,
      ...dados
    });
    // Envia para psicólogo
    await enviarLembrete({
      nome: psicologo.name,
      email: psicologo.email,
      ...dados
    });
  }
}

// Agenda para rodar todo dia às 08:00
cron.schedule('0 8 * * *', () => {
  enviarLembretesAgendados().catch(console.error);
});

module.exports = { enviarLembretesAgendados };
