import type { Request, Response } from "express"
import Device from "../models/Device"
import { authenticate } from "../middleware/auth"

interface AuthRequest extends Request {
  user?: any
}

/**
 * Lista todos os dispositivos do usuário autenticado
 */
export const getDevices = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Usuário não autenticado"
      });
    }

    const devices = await Device.find({ userId })
      .sort({ lastUsed: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: {
        devices: devices.map(device => ({
          _id: device._id,
          deviceName: device.deviceName,
          ipAddress: device.ipAddress,
          location: device.location,
          isTrusted: device.isTrusted,
          lastUsed: device.lastUsed,
          firstSeen: device.firstSeen
        }))
      }
    });
  } catch (error) {
    console.error("❌ Erro ao listar dispositivos:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    });
  }
}

/**
 * Marca um dispositivo como confiável ou não confiável
 */
export const updateDeviceTrust = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    const { deviceId } = req.params;
    const { isTrusted } = req.body;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Usuário não autenticado"
      });
    }

    if (typeof isTrusted !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: "isTrusted deve ser um valor booleano"
      });
    }

    const device = await Device.findOne({
      _id: deviceId,
      userId: userId
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        message: "Dispositivo não encontrado"
      });
    }

    device.isTrusted = isTrusted;
    await device.save();

    return res.status(200).json({
      success: true,
      message: `Dispositivo ${isTrusted ? 'marcado como confiável' : 'removido dos confiáveis'}`,
      data: {
        device: {
          _id: device._id,
          deviceName: device.deviceName,
          isTrusted: device.isTrusted
        }
      }
    });
  } catch (error) {
    console.error("❌ Erro ao atualizar confiança do dispositivo:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    });
  }
}

/**
 * Remove um dispositivo (revoga acesso)
 */
export const removeDevice = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    const { deviceId } = req.params;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Usuário não autenticado"
      });
    }

    const device = await Device.findOne({
      _id: deviceId,
      userId: userId
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        message: "Dispositivo não encontrado"
      });
    }

    await Device.deleteOne({ _id: deviceId, userId: userId });

    // Log security event
    const { logSecurityEvent } = await import("../services/securityMonitoring");
    logSecurityEvent('DEVICE_REMOVED', {
      userId: userId.toString(),
      ipAddress: req.ip || req.headers['x-forwarded-for'] as string || 'unknown',
      userAgent: req.get('User-Agent'),
      details: {
        deviceId: deviceId,
        deviceName: device.deviceName
      }
    });

    return res.status(200).json({
      success: true,
      message: "Dispositivo removido com sucesso"
    });
  } catch (error) {
    console.error("❌ Erro ao remover dispositivo:", error);
    return res.status(500).json({
      success: false,
      message: "Erro interno do servidor"
    });
  }
}

