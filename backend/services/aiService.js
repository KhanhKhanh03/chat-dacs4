
const OpenAI = require('openai');
require('dotenv').config();

// Groq API configuration
const apiKey = process.env.GROQ_API_KEY;
const model = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const groq = new OpenAI({
    baseURL: 'https://api.groq.com/openai/v1',
    apiKey: apiKey || 'missing-groq-api-key',
    timeout: 30000,
    maxRetries: 2,
});

// Handle Groq API errors
function getGroqErrorMessage(error, action) {
    const status = error.status || error.statusCode;

    console.error(`Groq ${action} error:`, {
        status,
        code: error.code,
        message: error.message,
    });

    if (status === 401 || status === 403) {
        return 'Groq API key không hợp lệ hoặc không có quyền truy cập. Vui lòng kiểm tra GROQ_API_KEY trong file .env.';
    }

    if (status === 402) {
        return 'Groq API yêu cầu thanh toán hoặc tài khoản không đủ hạn mức.';
    }

    if (status === 429) {
        return 'Groq API đang vượt giới hạn yêu cầu hoặc hạn mức sử dụng. Vui lòng thử lại sau.';
    }

    if (status === 400 || status === 404) {
        return 'Yêu cầu Groq không hợp lệ hoặc model không khả dụng. Vui lòng kiểm tra GROQ_MODEL.';
    }

    if (status === 413) {
        return 'Nội dung cuộc trò chuyện quá dài. Vui lòng thử với phạm vi tin nhắn ngắn hơn.';
    }

    if (status >= 500) {
        return 'Máy chủ Groq đang gặp sự cố. Vui lòng thử lại sau.';
    }

    if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
        return 'Kết nối đến Groq bị timeout. Vui lòng thử lại.';
    }

    return `Không thể thực hiện ${action} bằng AI: ${error.message}`;
}

class AIService {
    // Summarize conversation messages
    async summarizeMessages(messages) {
        try {
            if (!apiKey) {
                throw new Error('Thiếu GROQ_API_KEY trong file .env.');
            }

            if (!messages || messages.length === 0) {
                return 'Không có tin nhắn mới để tóm tắt.';
            }

            const conversationText = messages.map(msg => {
                const sender = msg.senderId?.fullName || 'Unknown';
                const time = msg.createdAt
                    ? new Date(msg.createdAt).toLocaleString('vi-VN')
                    : '';

                return `[${time}] ${sender}: ${msg.content || '[File/Ảnh]'}`;
            }).join('\n');

            const prompt = `
Bạn là trợ lý AI hỗ trợ tóm tắt nội dung cuộc trò chuyện.

Hãy tóm tắt các tin nhắn sau bằng tiếng Việt.
Yêu cầu:
- Tóm tắt ngắn gọn, tối đa 100 từ.
- Trình bày dưới dạng các gạch đầu dòng.
- Nêu những thông tin và vấn đề quan trọng nhất.
- Không tự suy diễn hoặc thêm thông tin không có trong cuộc trò chuyện.

Nội dung cuộc trò chuyện:
${conversationText}
`;

            const response = await groq.chat.completions.create({
                model,
                messages: [
                    {
                        role: 'system',
                        content: 'Bạn là trợ lý AI chuyên tóm tắt nội dung hội thoại bằng tiếng Việt.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.5,
                max_completion_tokens: 512,
            });

            return response.choices?.[0]?.message?.content?.trim()
                || 'Không thể tạo bản tóm tắt.';

        } catch (error) {
            throw new Error(getGroqErrorMessage(error, 'tóm tắt'));
        }
    }

    // Search information in conversation messages using AI
    async searchWithAI(messages, query) {
        try {
            if (!apiKey) {
                throw new Error('Thiếu GROQ_API_KEY trong file .env.');
            }

            if (!messages || messages.length === 0) {
                return 'Không có tin nhắn nào trong cuộc trò chuyện để tìm kiếm.';
            }

            if (!query || !query.trim()) {
                return 'Vui lòng nhập nội dung cần tìm kiếm.';
            }

            const conversationText = messages.map(msg => {
                const sender = msg.senderId?.fullName || 'Unknown';
                const time = msg.createdAt
                    ? new Date(msg.createdAt).toLocaleString('vi-VN')
                    : '';

                return `[${time}] ${sender}: ${msg.content || '[File/Ảnh]'}`;
            }).join('\n');

            const prompt = `
Bạn là trợ lý AI hỗ trợ tìm kiếm thông tin trong lịch sử trò chuyện.

Câu hỏi tìm kiếm của người dùng:
"${query}"

Lịch sử cuộc trò chuyện:
${conversationText}

Yêu cầu:
- Chỉ sử dụng thông tin có trong lịch sử cuộc trò chuyện được cung cấp.
- Tìm cả thông tin diễn đạt tương đương hoặc gần nghĩa với câu hỏi.
- Nếu tìm thấy, hãy trả lời chính xác, rõ ràng bằng tiếng Việt.
- Nếu có thể, hãy nêu người gửi và thời gian của tin nhắn chứa thông tin.
- Không tự suy diễn hoặc bịa đặt thông tin.
- Nếu không tìm thấy thông tin phù hợp, hãy trả lời chính xác:
"Tôi không tìm thấy thông tin này trong đoạn chat".
`;

            const response = await groq.chat.completions.create({
                model,
                messages: [
                    {
                        role: 'system',
                        content: 'Bạn là trợ lý AI chuyên tìm kiếm thông tin trong lịch sử trò chuyện. Luôn trả lời bằng tiếng Việt và không được bịa đặt thông tin.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.3,
                max_completion_tokens: 1024,
            });

            return response.choices?.[0]?.message?.content?.trim()
                || 'Không tìm thấy kết quả phù hợp.';

        } catch (error) {
            throw new Error(getGroqErrorMessage(error, 'tìm kiếm'));
        }
    }
}

module.exports = new AIService();