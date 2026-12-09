import { describe, it, expect } from 'vitest';
import { VideoCallService } from '../videoCallService';

describe('VideoCallService', () => {
  it('deve gerar dados de videochamada válidos', () => {
    const sessionId = 'sessao123';
    const name = 'Psicólogo';
    const data = VideoCallService.generateVideoCallData(sessionId, name);
    expect(data.roomId).toBe('psi_sessao123');
    expect(data.token).toBeTruthy();
    expect(data.videoCallUrl).toContain('meet.jit.si');
    expect(data.publicUrl).toContain('/video-call/');
    expect(VideoCallService.isTokenValid(data.expiresAt)).toBe(true);
  });

  it('deve gerar config do Jitsi', () => {
    const config = VideoCallService.getJitsiConfig('sala', 'Nome', 'email@teste.com');
    expect(config.roomName).toBe('sala');
    expect(config.userInfo.displayName).toBe('Nome');
    expect(config.userInfo.email).toBe('email@teste.com');
  });
});
