import FormResponse from "../models/FormResponse";
import cron from "node-cron";

/**
 * Serviço de limpeza de respostas de formulários antigas
 * - Remove arquivos base64 de respostas com mais de X meses
 * - Mantém os metadados e respostas de texto
 */

const MONTHS_TO_KEEP_FILES = 12; // Manter arquivos por 12 meses
const MONTHS_TO_ARCHIVE = 24; // Arquivar respostas com mais de 24 meses

/**
 * Remove dados de arquivos base64 de respostas antigas
 * Mantém os metadados (nome, tipo, tamanho) para referência
 */
export const cleanupOldFileData = async (): Promise<void> => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - MONTHS_TO_KEEP_FILES);

  console.log(`🧹 Iniciando limpeza de arquivos base64 anteriores a ${cutoffDate.toLocaleDateString('pt-BR')}`);

  try {
    // Buscar respostas antigas com arquivos
    const oldResponses = await FormResponse.find({
      completedAt: { $lt: cutoffDate },
      "answers.fileData.data": { $exists: true, $ne: null }
    });

    let filesCleanedCount = 0;
    let spaceSavedBytes = 0;

    for (const response of oldResponses) {
      let modified = false;

      for (const answer of response.answers) {
        if (answer.fileData?.data) {
          // Calcular espaço economizado (aproximado)
          spaceSavedBytes += Math.round((answer.fileData.data.length * 3) / 4);
          
          // Remover apenas os dados base64, manter metadados
          answer.fileData = {
            name: answer.fileData.name,
            type: answer.fileData.type,
            size: answer.fileData.size,
            data: "[ARQUIVO REMOVIDO - Dados antigos limpos automaticamente]"
          } as any;
          
          filesCleanedCount++;
          modified = true;
        }
      }

      if (modified) {
        await response.save();
      }
    }

    const spaceSavedMB = (spaceSavedBytes / (1024 * 1024)).toFixed(2);
    console.log(`✅ Limpeza concluída: ${filesCleanedCount} arquivos limpos, ~${spaceSavedMB}MB liberados`);

  } catch (error) {
    console.error("❌ Erro na limpeza de arquivos:", error);
  }
};

/**
 * Remove respostas muito antigas (opcional - desabilitado por padrão)
 * Cuidado: isso remove permanentemente os dados!
 */
export const archiveVeryOldResponses = async (): Promise<void> => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - MONTHS_TO_ARCHIVE);

  console.log(`📦 Arquivando respostas anteriores a ${cutoffDate.toLocaleDateString('pt-BR')}`);

  try {
    // Apenas marca como arquivado, não deleta
    const result = await FormResponse.updateMany(
      {
        completedAt: { $lt: cutoffDate },
        status: "completed"
      },
      {
        $set: { 
          status: "archived" as any,
          archivedAt: new Date()
        }
      }
    );

    console.log(`✅ ${result.modifiedCount} respostas arquivadas`);

  } catch (error) {
    console.error("❌ Erro ao arquivar respostas:", error);
  }
};

/**
 * Obtém estatísticas de uso de espaço
 */
export const getStorageStats = async (): Promise<{
  totalResponses: number;
  responsesWithFiles: number;
  estimatedStorageMB: number;
}> => {
  try {
    const totalResponses = await FormResponse.countDocuments();
    
    const responsesWithFiles = await FormResponse.countDocuments({
      "answers.fileData.data": { $exists: true, $regex: /^data:/ }
    });

    // Estimar espaço usado (amostragem)
    const sampleResponses = await FormResponse.find({
      "answers.fileData.data": { $exists: true, $regex: /^data:/ }
    }).limit(100);

    let totalBytes = 0;
    for (const response of sampleResponses) {
      for (const answer of response.answers) {
        if (answer.fileData?.data && answer.fileData.data.startsWith('data:')) {
          totalBytes += Math.round((answer.fileData.data.length * 3) / 4);
        }
      }
    }

    // Extrapolar para total
    const avgBytesPerResponse = sampleResponses.length > 0 
      ? totalBytes / sampleResponses.length 
      : 0;
    const estimatedTotalBytes = avgBytesPerResponse * responsesWithFiles;
    const estimatedStorageMB = estimatedTotalBytes / (1024 * 1024);

    return {
      totalResponses,
      responsesWithFiles,
      estimatedStorageMB: Math.round(estimatedStorageMB * 100) / 100
    };

  } catch (error) {
    console.error("❌ Erro ao obter estatísticas:", error);
    return { totalResponses: 0, responsesWithFiles: 0, estimatedStorageMB: 0 };
  }
};

/**
 * Inicia o job de limpeza periódica
 * Executa todo primeiro dia do mês às 3h da manhã
 */
export const startCleanupJob = (): void => {
  // Executar no dia 1 de cada mês às 03:00
  cron.schedule("0 3 1 * *", async () => {
    console.log("🕐 Executando limpeza mensal de arquivos antigos...");
    await cleanupOldFileData();
  });

  console.log("🧹 Serviço de limpeza de arquivos agendado (mensal, dia 1 às 03:00)");
};

/**
 * Executa limpeza manual (para uso via API admin)
 */
export const runManualCleanup = async (): Promise<{
  filesCleanedCount: number;
  spaceSavedMB: string;
}> => {
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - MONTHS_TO_KEEP_FILES);

  const oldResponses = await FormResponse.find({
    completedAt: { $lt: cutoffDate },
    "answers.fileData.data": { $exists: true, $regex: /^data:/ }
  });

  let filesCleanedCount = 0;
  let spaceSavedBytes = 0;

  for (const response of oldResponses) {
    let modified = false;

    for (const answer of response.answers) {
      if (answer.fileData?.data && answer.fileData.data.startsWith('data:')) {
        spaceSavedBytes += Math.round((answer.fileData.data.length * 3) / 4);
        
        answer.fileData = {
          name: answer.fileData.name,
          type: answer.fileData.type,
          size: answer.fileData.size,
          data: "[ARQUIVO REMOVIDO]"
        } as any;
        
        filesCleanedCount++;
        modified = true;
      }
    }

    if (modified) {
      await response.save();
    }
  }

  return {
    filesCleanedCount,
    spaceSavedMB: (spaceSavedBytes / (1024 * 1024)).toFixed(2)
  };
};

export default {
  cleanupOldFileData,
  archiveVeryOldResponses,
  getStorageStats,
  startCleanupJob,
  runManualCleanup
};

