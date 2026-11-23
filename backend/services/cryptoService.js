const crypto = require('crypto');
require('dotenv').config();

/**
 * ============================================================
 * CRYPTO SERVICE
 * ------------------------------------------------------------
 * Chịu trách nhiệm mã hóa và giải mã dữ liệu (AES-256).
 * - Mã hóa Tin nhắn (Text)
 * - Mã hóa File (Buffer: Ảnh, Tài liệu...)
 * ============================================================
 */

// Lấy khóa bí mật từ biến môi trường
const RAW_SECRET = process.env.CRYPTO_SECRET_KEY || 'koqo_secret_key_sieu_bao_mat_32_bytes_';

// BĂM CHUỖI KEY THÀNH 32 BYTES CHUẨN XÁC ĐỂ TRÁNH LỖI "Invalid key length"
const SECRET_KEY = crypto.createHash('sha256').update(RAW_SECRET).digest();

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16; // Độ dài IV cho AES

class CryptoService {
  // ==================== TEXT ENCRYPTION ====================

  /**
   * Mã hóa chuỗi văn bản (VD: Tin nhắn text, link)
   * @param {String} text
   * @returns {String} Chuỗi đã mã hóa dạng "iv:authTag:encrypted"
   */
  encryptText(text) {
    if (!text || typeof text !== 'string') return text;
    try {
      // Tạo IV ngẫu nhiên cho mỗi lần mã hóa
      const iv = crypto.randomBytes(IV_LENGTH);
      
      // SỬA: Dùng SECRET_KEY (đã được băm thành 32 bytes) thay vì Buffer.from(RAW_SECRET)
      const cipher = crypto.createCipheriv(ALGORITHM, SECRET_KEY, iv);
      
      // Mã hóa
      let encrypted = cipher.update(text, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      
      // Lấy Auth Tag (để chống giả mạo dữ liệu)
      const authTag = cipher.getAuthTag().toString('hex');
      
      // Trả về dạng: iv:authTag:encrypted
      return `${iv.toString('hex')}:${authTag}:${encrypted}`;
    } catch (err) {
      console.error('Encrypt Text error:', err);
      return text;
    }
  }

  /**
   * Giải mã chuỗi văn bản
   * @param {String} encryptedText - Chuỗi đã mã hóa "iv:authTag:encrypted"
   * @returns {String} Văn bản gốc
   */
  decryptText(encryptedText) {
    if (!encryptedText || typeof encryptedText !== 'string') return encryptedText;
    try {
      const parts = encryptedText.split(':');
      // Nếu không phải định dạng đã mã hóa (VD: dữ liệu cũ) thì trả về nguyên gốc
      if (parts.length !== 3) return encryptedText; 
      
      const [ivHex, authTagHex, encrypted] = parts;
      
      // SỬA: Dùng SECRET_KEY
      const decipher = crypto.createDecipheriv(
        ALGORITHM, 
        SECRET_KEY, 
        Buffer.from(ivHex, 'hex')
      );
      
      // Set Auth Tag để xác thực
      decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
      
      // Giải mã
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (err) {
      console.error('Decrypt Text error:', err);
      return encryptedText;
    }
  }

  // ==================== FILE (BUFFER) ENCRYPTION ====================

  /**
   * Mã hóa File (Ảnh, Tài liệu) dưới dạng Buffer
   * @param {Buffer} fileBuffer - Dữ liệu file gốc
   * @returns {Buffer} Dữ liệu file đã mã hóa (bao gồm cả IV ở đầu)
   */
  encryptFile(fileBuffer) {
    if (!fileBuffer) return fileBuffer;
    try {
      const iv = crypto.randomBytes(IV_LENGTH);
      // SỬA: Dùng SECRET_KEY
      const cipher = crypto.createCipheriv(ALGORITHM, SECRET_KEY, iv);
      
      // Mã hóa Buffer
      const encryptedBuffer = Buffer.concat([
        cipher.update(fileBuffer),
        cipher.final()
      ]);
      
      const authTag = cipher.getAuthTag();
      
      // Trả về: [IV (16 bytes)] + [AuthTag (16 bytes)] + [Dữ liệu mã hóa]
      return Buffer.concat([iv, authTag, encryptedBuffer]);
    } catch (err) {
      console.error('Encrypt File error:', err);
      return fileBuffer;
    }
  }

  /**
   * Giải mã File dưới dạng Buffer
   * @param {Buffer} encryptedBuffer - File đã mã hóa
   * @returns {Buffer} File gốc
   */
  decryptFile(encryptedBuffer) {
    if (!encryptedBuffer) return encryptedBuffer;
    try {
      const iv = encryptedBuffer.subarray(0, IV_LENGTH);
      const authTag = encryptedBuffer.subarray(IV_LENGTH, IV_LENGTH + 16);
      const encryptedData = encryptedBuffer.subarray(IV_LENGTH + 16);

      // SỬA: Dùng SECRET_KEY
      const decipher = crypto.createDecipheriv(
        ALGORITHM, 
        SECRET_KEY, 
        iv
      );
      decipher.setAuthTag(authTag);

      const decryptedBuffer = Buffer.concat([
        decipher.update(encryptedData),
        decipher.final()
      ]);

      return decryptedBuffer;
    } catch (err) {
      console.error('Decrypt File error:', err);
      return encryptedBuffer;
    }
  }

  // ==================== SIGNATURE / HASH ====================

  /**
   * Tạo mã băm (Hash) hoặc chữ ký cho tin nhắn (để kiểm tra toàn vẹn dữ liệu)
   * @param {String} text 
   * @returns {String} SHA-256 Hash
   */
  generateSignature(text) {
    if (!text) return null;
    return crypto.createHash('sha256').update(text).digest('hex');
  }
}

module.exports = new CryptoService();