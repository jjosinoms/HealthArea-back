import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth";
import User from "../models/User";
import Patient from "../models/Patient";
import Session from "../models/Session";
import MedicalRecord from "../models/MedicalRecord";
import Finance from "../models/Finance";
import Conversation from "../models/Conversation";
import Message from "../models/Message";
import ChatForm from "../models/ChatForm";
import FormResponse from "../models/FormResponse";
import archiver from "archiver";

/**
 * Exporta todos os dados do usuário em formato ZIP
 * Contém arquivos JSON organizados por categoria
 */
export const exportUserData = async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Não autorizado" });
    }

    console.log(`📦 Iniciando exportação de dados para usuário ${userId}`);

    // Buscar todos os dados do usuário
    const [
      user,
      patients,
      sessions,
      medicalRecords,
      finances,
      conversations,
      chatForms,
      formResponses
    ] = await Promise.all([
      User.findById(userId).select("-password -twoFactorSecret").lean(),
      Patient.find({ psychologistId: userId }).lean(),
      Session.find({ psychologistId: userId }).lean(),
      MedicalRecord.find({ psychologistId: userId }).lean(),
      Finance.find({ psychologistId: userId }).lean(),
      Conversation.find({ professionalId: userId }).lean(),
      ChatForm.find({ professionalId: userId }).lean(),
      FormResponse.find({ professionalId: userId }).lean()
    ]);

    // Buscar mensagens das conversas
    const conversationIds = conversations.map(c => c._id);
    const messages = await Message.find({ 
      conversationId: { $in: conversationIds } 
    }).lean();

    // Preparar dados para exportação
    const exportData = {
      exportInfo: {
        exportDate: new Date().toISOString(),
        exportedBy: user?.name || "Usuário",
        email: user?.email,
        systemVersion: "1.0.0",
        dataCategories: [
          "perfil",
          "pacientes", 
          "sessoes",
          "prontuarios",
          "financas",
          "conversas",
          "mensagens",
          "formularios",
          "respostas_formularios"
        ]
      },
      perfil: sanitizeUserData(user),
      pacientes: patients.map(p => sanitizePatientData(p)),
      sessoes: sessions.map(s => sanitizeSessionData(s)),
      prontuarios: medicalRecords.map(r => sanitizeMedicalRecordData(r)),
      financas: finances.map(f => sanitizeFinanceData(f)),
      conversas: conversations.map(c => sanitizeConversationData(c)),
      mensagens: messages.map(m => sanitizeMessageData(m)),
      formularios: chatForms.map(f => sanitizeFormData(f)),
      respostas_formularios: formResponses.map(r => sanitizeFormResponseData(r))
    };

    // Estatísticas
    const stats = {
      totalPacientes: patients.length,
      totalSessoes: sessions.length,
      totalProntuarios: medicalRecords.length,
      totalFinancas: finances.length,
      totalConversas: conversations.length,
      totalMensagens: messages.length,
      totalFormularios: chatForms.length,
      totalRespostasFormularios: formResponses.length
    };

    console.log(`📊 Estatísticas da exportação:`, stats);

    // Gerar nome do arquivo
    const sanitizedName = (user?.name || "usuario").replace(/[^a-zA-Z0-9]/g, "_");
    const dateStr = new Date().toISOString().split("T")[0];
    const filename = `backup_${sanitizedName}_${dateStr}.zip`;

    // Configurar resposta para download de ZIP
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    // Criar arquivo ZIP
    const archive = archiver("zip", { zlib: { level: 9 } });
    
    archive.on("error", (err) => {
      console.error("Erro ao criar ZIP:", err);
      throw err;
    });

    // Pipe para a resposta
    archive.pipe(res);

    // Adicionar arquivo principal com todos os dados
    archive.append(JSON.stringify(exportData, null, 2), { 
      name: "dados_completos.json" 
    });

    // Adicionar arquivo de estatísticas
    archive.append(JSON.stringify({
      ...exportData.exportInfo,
      estatisticas: stats
    }, null, 2), { 
      name: "info_exportacao.json" 
    });

    // Adicionar arquivos separados por categoria (para facilitar leitura)
    archive.append(JSON.stringify(exportData.perfil, null, 2), { 
      name: "dados/01_perfil.json" 
    });
    archive.append(JSON.stringify(exportData.pacientes, null, 2), { 
      name: "dados/02_pacientes.json" 
    });
    archive.append(JSON.stringify(exportData.sessoes, null, 2), { 
      name: "dados/03_sessoes.json" 
    });
    archive.append(JSON.stringify(exportData.prontuarios, null, 2), { 
      name: "dados/04_prontuarios.json" 
    });
    archive.append(JSON.stringify(exportData.financas, null, 2), { 
      name: "dados/05_financas.json" 
    });
    archive.append(JSON.stringify(exportData.conversas, null, 2), { 
      name: "dados/06_conversas.json" 
    });
    archive.append(JSON.stringify(exportData.mensagens, null, 2), { 
      name: "dados/07_mensagens.json" 
    });
    archive.append(JSON.stringify(exportData.formularios, null, 2), { 
      name: "dados/08_formularios.json" 
    });
    archive.append(JSON.stringify(exportData.respostas_formularios, null, 2), { 
      name: "dados/09_respostas_formularios.json" 
    });

    // Adicionar README
    const readme = generateReadme(exportData.exportInfo, stats);
    archive.append(readme, { name: "LEIA-ME.txt" });

    // Finalizar o arquivo ZIP
    await archive.finalize();

    console.log(`✅ Exportação concluída para usuário ${userId}`);

  } catch (error) {
    console.error("Erro na exportação de dados:", error);
    return res.status(500).json({
      success: false,
      message: "Erro ao exportar dados. Tente novamente."
    });
  }
};

/**
 * Retorna estatísticas dos dados do usuário (preview antes de exportar)
 */
export const getExportStats = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Não autorizado" });
    }

    const [
      patientsCount,
      sessionsCount,
      recordsCount,
      financesCount,
      conversationsCount,
      formsCount,
      responsesCount
    ] = await Promise.all([
      Patient.countDocuments({ psychologistId: userId }),
      Session.countDocuments({ psychologistId: userId }),
      MedicalRecord.countDocuments({ psychologistId: userId }),
      Finance.countDocuments({ psychologistId: userId }),
      Conversation.countDocuments({ professionalId: userId }),
      ChatForm.countDocuments({ professionalId: userId }),
      FormResponse.countDocuments({ professionalId: userId })
    ]);

    // Estimar tamanho aproximado
    const estimatedSizeKB = Math.round(
      (patientsCount * 2) + 
      (sessionsCount * 1) + 
      (recordsCount * 5) + 
      (financesCount * 0.5) + 
      (conversationsCount * 0.5) + 
      (formsCount * 2) + 
      (responsesCount * 3)
    );

    return res.status(200).json({
      success: true,
      data: {
        pacientes: patientsCount,
        sessoes: sessionsCount,
        prontuarios: recordsCount,
        financas: financesCount,
        conversas: conversationsCount,
        formularios: formsCount,
        respostasFormularios: responsesCount,
        tamanhoEstimadoKB: estimatedSizeKB,
        tamanhoEstimado: estimatedSizeKB > 1024 
          ? `${(estimatedSizeKB / 1024).toFixed(1)} MB` 
          : `${estimatedSizeKB} KB`
      }
    });
  } catch (error) {
    console.error("Erro ao obter estatísticas:", error);
    return res.status(500).json({
      success: false,
      message: "Erro ao obter estatísticas"
    });
  }
};

// ========== FUNÇÕES AUXILIARES ==========

function sanitizeUserData(user: any) {
  if (!user) return null;
  return {
    id: user._id?.toString(),
    nome: user.name,
    email: user.email,
    telefone: user.phone,
    especialidade: user.role,
    crp: user.crp,
    dataCadastro: user.createdAt,
    ultimoAcesso: user.lastLogin
  };
}

function sanitizePatientData(patient: any) {
  return {
    id: patient._id?.toString(),
    nome: patient.name,
    email: patient.email,
    telefone: patient.phone,
    dataNascimento: patient.birthDate,
    endereco: patient.address,
    contatoEmergencia: patient.emergencyContact,
    status: patient.status,
    observacoes: patient.notes,
    dataCadastro: patient.createdAt
  };
}

function sanitizeSessionData(session: any) {
  return {
    id: session._id?.toString(),
    pacienteId: session.patientId?.toString(),
    data: session.date,
    horario: session.time,
    duracao: session.duration,
    tipo: session.type,
    status: session.status,
    notas: session.notes,
    valor: session.value,
    dataCriacao: session.createdAt
  };
}

function sanitizeMedicalRecordData(record: any) {
  return {
    id: record._id?.toString(),
    pacienteId: record.patientId?.toString(),
    sessaoId: record.sessionId?.toString(),
    data: record.date,
    notasSessao: record.sessionNotes,
    evolucao: record.evolution,
    diagnostico: record.diagnosis,
    planoTratamento: record.treatmentPlan,
    observacoes: record.observations,
    dataCriacao: record.createdAt
  };
}

function sanitizeFinanceData(finance: any) {
  return {
    id: finance._id?.toString(),
    pacienteId: finance.patientId?.toString(),
    sessaoId: finance.sessionId?.toString(),
    tipo: finance.type,
    descricao: finance.description,
    valor: finance.amount,
    data: finance.date,
    status: finance.status,
    metodoPagamento: finance.paymentMethod,
    dataCriacao: finance.createdAt
  };
}

function sanitizeConversationData(conversation: any) {
  return {
    id: conversation._id?.toString(),
    pacienteId: conversation.patientId?.toString(),
    nomePaciente: conversation.patientName,
    status: conversation.status,
    ultimaMensagem: conversation.lastMessageAt,
    dataCriacao: conversation.createdAt
  };
}

function sanitizeMessageData(message: any) {
  return {
    id: message._id?.toString(),
    conversaId: message.conversationId?.toString(),
    remetente: message.senderName,
    tipoRemetente: message.senderType,
    conteudo: message.content,
    tipo: message.type,
    prioridade: message.priority,
    lida: message.isRead,
    dataEnvio: message.createdAt
  };
}

function sanitizeFormData(form: any) {
  return {
    id: form._id?.toString(),
    nome: form.name,
    descricao: form.description,
    categoria: form.category,
    tempoEstimado: form.estimatedTime,
    perguntas: form.questions?.map((q: any) => ({
      pergunta: q.question,
      tipo: q.type,
      obrigatoria: q.required,
      opcoes: q.options
    })),
    ativo: form.isActive,
    dataCriacao: form.createdAt
  };
}

function sanitizeFormResponseData(response: any) {
  return {
    id: response._id?.toString(),
    formularioId: response.formId?.toString(),
    nomeFormulario: response.formName,
    pacienteId: response.patientId?.toString(),
    status: response.status,
    respostas: response.answers?.map((a: any) => ({
      pergunta: a.questionText,
      tipo: a.type,
      resposta: a.answer,
      arquivoAnexado: a.fileData ? {
        nome: a.fileData.name,
        tipo: a.fileData.type,
        tamanho: a.fileData.size
        // Não incluir data base64 para economizar espaço
      } : null
    })),
    dataEnvio: response.sentAt,
    dataResposta: response.completedAt
  };
}

function generateReadme(info: any, stats: any): string {
  return `
===============================================
        BACKUP DE DADOS - HEALTH AREA
===============================================

Data da exportação: ${new Date(info.exportDate).toLocaleString('pt-BR')}
Exportado por: ${info.exportedBy}
Email: ${info.email}

-----------------------------------------------
                ESTATÍSTICAS
-----------------------------------------------
Pacientes:              ${stats.totalPacientes}
Sessões:                ${stats.totalSessoes}
Prontuários:            ${stats.totalProntuarios}
Registros Financeiros:  ${stats.totalFinancas}
Conversas:              ${stats.totalConversas}
Mensagens:              ${stats.totalMensagens}
Formulários:            ${stats.totalFormularios}
Respostas de Forms:     ${stats.totalRespostasFormularios}

-----------------------------------------------
             ESTRUTURA DO BACKUP
-----------------------------------------------

📁 dados/
   ├── 01_perfil.json           - Seus dados de perfil
   ├── 02_pacientes.json        - Lista de pacientes
   ├── 03_sessoes.json          - Agendamentos e sessões
   ├── 04_prontuarios.json      - Prontuários médicos
   ├── 05_financas.json         - Registros financeiros
   ├── 06_conversas.json        - Conversas do chat
   ├── 07_mensagens.json        - Mensagens das conversas
   ├── 08_formularios.json      - Templates de formulários
   └── 09_respostas_forms.json  - Respostas dos pacientes

📄 dados_completos.json  - Todos os dados em um único arquivo
📄 info_exportacao.json  - Informações sobre esta exportação
📄 LEIA-ME.txt           - Este arquivo

-----------------------------------------------
              INFORMAÇÕES LEGAIS
-----------------------------------------------

Este backup contém dados pessoais e sensíveis
protegidos pela LGPD (Lei Geral de Proteção de Dados).

IMPORTANTE:
- Mantenha este arquivo em local seguro
- Não compartilhe com terceiros não autorizados
- Os dados são de sua responsabilidade após download
- Em caso de dúvidas, contate o suporte

-----------------------------------------------
         © ${new Date().getFullYear()} Health Area
       Sistema de Gestão para Profissionais de Saúde
-----------------------------------------------
`.trim();
}

