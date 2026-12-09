import sharp from 'sharp';

/**
 * Serviço para compressão e otimização de arquivos
 * Reduz significativamente o tamanho dos arquivos antes de salvar no MongoDB
 */

interface CompressionResult {
  buffer: Buffer;
  size: number;
  originalSize: number;
  compressionRatio: number;
  optimized: boolean;
}

/**
 * Comprime imagens usando Sharp
 * Reduz tamanho em 60-80% mantendo qualidade visual aceitável
 */
export async function compressImage(
  buffer: Buffer,
  mimetype: string,
  maxWidth: number = 1920,
  maxHeight: number = 1920,
  quality: number = 85
): Promise<CompressionResult> {
  const originalSize = buffer.length;

  try {
    let sharpInstance = sharp(buffer);

    // Obter metadados da imagem
    const metadata = await sharpInstance.metadata();
    
    // Verificar se precisa redimensionar
    const needsResize = metadata.width && metadata.height && 
      (metadata.width > maxWidth || metadata.height > maxHeight);

    if (needsResize) {
      sharpInstance = sharpInstance.resize(maxWidth, maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    // Comprimir baseado no tipo
    let compressedBuffer: Buffer;

    if (mimetype.includes('jpeg') || mimetype.includes('jpg')) {
      compressedBuffer = await sharpInstance
        .jpeg({ quality, mozjpeg: true })
        .toBuffer();
    } else if (mimetype.includes('png')) {
      // PNG: usar compressão mais agressiva
      compressedBuffer = await sharpInstance
        .png({ 
          quality: quality - 10, // PNG geralmente precisa de qualidade menor
          compressionLevel: 9 
        })
        .toBuffer();
    } else if (mimetype.includes('webp')) {
      compressedBuffer = await sharpInstance
        .webp({ quality })
        .toBuffer();
    } else if (mimetype.includes('gif')) {
      // GIF: tentar converter para PNG se possível (melhor compressão)
      compressedBuffer = await sharpInstance
        .png({ quality: quality - 10 })
        .toBuffer();
    } else {
      // Outros formatos: retornar original
      return {
        buffer,
        size: originalSize,
        originalSize,
        compressionRatio: 1,
        optimized: false,
      };
    }

    const compressionRatio = compressedBuffer.length / originalSize;
    const optimized = compressionRatio < 0.9; // Considera otimizado se reduziu >10%

    return {
      buffer: compressedBuffer,
      size: compressedBuffer.length,
      originalSize,
      compressionRatio,
      optimized,
    };
  } catch (error) {
    console.error('Erro ao comprimir imagem:', error);
    // Em caso de erro, retornar original
    return {
      buffer,
      size: originalSize,
      originalSize,
      compressionRatio: 1,
      optimized: false,
    };
  }
}

/**
 * Verifica se o arquivo é uma imagem que pode ser comprimida
 */
export function isImage(mimetype: string): boolean {
  return mimetype.startsWith('image/');
}

/**
 * Verifica se o arquivo deve usar GridFS (arquivos grandes)
 */
export function shouldUseGridFS(size: number, threshold: number = 5 * 1024 * 1024): boolean {
  return size > threshold; // 5MB por padrão
}

/**
 * Obtém o tipo MIME otimizado após compressão
 */
export function getOptimizedMimeType(originalMimeType: string): string {
  if (originalMimeType.includes('gif')) {
    return 'image/png'; // GIFs são convertidos para PNG
  }
  return originalMimeType;
}

/**
 * Estima economia de espaço após compressão
 */
export function estimateSpaceSavings(originalSize: number, compressionRatio: number): {
  saved: number;
  savedMB: number;
  savedPercent: number;
} {
  const saved = originalSize - (originalSize * compressionRatio);
  return {
    saved: Math.round(saved),
    savedMB: Math.round((saved / (1024 * 1024)) * 100) / 100,
    savedPercent: Math.round((1 - compressionRatio) * 100),
  };
}

