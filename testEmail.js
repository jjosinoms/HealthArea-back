// testEmail.js
const { enviarLembrete } = require('./src/utils/emailService');

enviarLembrete({
  nome: 'Teste',
  email: 'lembretes.healtharea@gmail.com',
  data: '26/09/2025',
  hora: '10:00',
  psicologo: 'Dra. Joana',
  linkVideo: 'https://meet.google.com/abc-defg-hij'
}).then(() => {
  console.log('Enviado!');
  process.exit(0);
}).catch((err) => {
  console.error('Erro ao enviar:', err);
  process.exit(1);
});
