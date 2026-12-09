import { Router } from 'express';
import { BackupController } from '../controllers/backupController';
import { authenticate } from '../middleware/auth';

const router = Router();
const backupController = new BackupController();

// Middleware: apenas usuários autenticados podem acessar rotas de backup
const authRequired = [authenticate];

/**
 * @route   GET /api/backup/test
 * @desc    Testar rota de backup
 * @access  Public (for testing)
 */
router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'Rotas de backup funcionando!',
    timestamp: new Date().toISOString()
  });
});

/**
 * @route   GET /api/backup/debug/googledrive
 * @desc    Debug Google Drive configuration
 * @access  Auth required
 */
router.get('/debug/googledrive', authRequired, backupController.debugGoogleDriveConfig.bind(backupController));

/**
 * @route   POST /api/backup/create
 * @desc    Criar backup manual
 * @access  Auth required
 */
router.post('/create', authRequired, backupController.createManualBackup.bind(backupController));

/**
 * @route   GET /api/backup/list
 * @desc    Listar todos os backups disponíveis
 * @access  Auth required
 */
router.get('/list', authRequired, backupController.listBackups.bind(backupController));

/**
 * @route   GET /api/backup/status
 * @desc    Obter status do sistema de backup
 * @access  Auth required
 */
router.get('/status', authRequired, backupController.getBackupStatus.bind(backupController));

/**
 * @route   GET /api/backup/download/:filename
 * @desc    Download de um backup específico
 * @access  Auth required
 */
router.get('/download/:filename', authRequired, backupController.downloadBackup.bind(backupController));

/**
 * @route   DELETE /api/backup/:filename
 * @desc    Deletar um backup específico
 * @access  Auth required
 */
router.delete('/:filename', authRequired, backupController.deleteBackup.bind(backupController));

/**
 * @route   PUT /api/backup/schedule
 * @desc    Atualizar configuração do schedule de backup
 * @access  Auth required
 */
router.put('/schedule', authRequired, backupController.updateBackupSchedule.bind(backupController));

/**
 * @route   POST /api/backup/restore
 * @desc    Restaurar backup (operacao critica - apenas admin)
 * @access  Auth required
 * @body    { backupPath: string, dryRun?: boolean, dropExisting?: boolean, collections?: string[] }
 */
router.post('/restore', authRequired, backupController.restoreBackup.bind(backupController));

export { router as backupRoutes };
