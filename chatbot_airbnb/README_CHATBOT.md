# Chatbot tư vấn phòng trọ / homestay (chuyển từ chatbot Chewy Chewy)

Giữ nguyên kiến trúc gốc: **semantic router → RAG (ChromaDB + vietnamese-sbert) → LLM → lịch sử hội thoại**,
nhưng đổi dữ liệu, bộ lọc và sửa các lỗi logic của bản tiệm bánh.

## Đối chiếu file cũ → file mới
| Chewy Chewy | Airbnb |
|---|---|
| `extract_urls.py`, `data_store.ipynb` (cào web) | `chatbot/ingest.py` (đọc thẳng MongoDB → Chroma) |
| `flask_serve.py` | `main.py` (`POST /chat`) + `chatbot/service.py` |
| `semantic_router/*` | `chatbot/router.py`, `chatbot/samples.py` |
| `rag/core_test.py` | `chatbot/retriever.py` + `chatbot/filters.py` |
| `reflection/core.py` | `chatbot/memory.py` + `chatbot/service.py` |
| `openai_client.py` | `chatbot/llm.py` (OpenAI hoặc Anthropic) |
| `embedding_model/core.py` | `chatbot/embeddings.py` |
| `chatbot_main.py`, `bot_streamlit.py` | `ChatWidget.tsx` + `app/api/chat/route.ts` |

## Lỗi của bản gốc đã sửa
1. **Router**: chuẩn hóa vector bằng *một* norm cho cả ma trận (sai), và lấy trung bình similarity với *mọi* câu mẫu (bị loãng). Nay chuẩn hóa từng dòng, lấy trung bình top-3.
2. **"Keyword search" không phải keyword**: nhánh thứ hai cũng là truy vấn embedding nên hai danh sách gần như trùng nhau. Nay là BM25 thật.
3. **RRF gộp theo `description`**: các sản phẩm trùng mô tả (nhiều Event Cake dùng chung một câu) bị gộp thành một. Nay gộp theo `id`.
4. **Semantic cache chỉ ghi, không bao giờ đọc**. Nay có đọc, và chỉ dùng cho câu hỏi chính sách (không phụ thuộc bộ lọc/phòng trống).
5. **Lịch sử**: lấy *toàn bộ* tin nhắn bằng `$contains session_id`. Nay giới hạn 6 lượt gần nhất, có TTL.
6. Prompt và `test_router.py` còn sót nội dung "hoa" (copy từ dự án khác); model embedding bị nạp 4 lần; không có fallback khi LLM lỗi.

## Phần mới cho bài toán thuê nhà
- **Hiểu điều kiện** (`filters.py`): loại (phòng trọ / homestay), khoảng giá ("dưới 2 triệu", "1tr5", "từ 1 đến 2 triệu"), số khách, khu vực, tiện nghi. Áp dụng làm *metadata filter* trước khi xếp hạng.
- **Nới lỏng điều kiện** khi không có kết quả (khu vực → giá → số khách) và báo cho khách biết.
- **Trả về thẻ phòng** (`cards`, `listingIds`) để web hiển thị `ListingCard`, không nhét URL ảnh vào văn bản.
- **Điểm uy tín** (`ReputationScore`) dùng làm tie-break khi xếp hạng.
- Mọi cuộc gọi LLM đều có **fallback** xác định → chat không bao giờ chết khi hết quota.

## Cài đặt (PowerShell, trong `ml\app-ml`)
```powershell
pip install -r requirements-chatbot.txt

# 1) nạp dữ liệu thử (9 tin mẫu) hoặc dữ liệu thật
python -m chatbot.ingest --from-json chatbot/sample_listings.json
python -m chatbot.ingest --from-mongo

# 2) chạy service (lần đầu sẽ tải model vietnamese-sbert)
uvicorn main:app --reload --port 8000

# 3) thử
curl -X POST http://localhost:8000/chat -H "Content-Type: application/json" `
  -d '{"sessionId":"t1","message":"phòng trọ dưới 2 triệu ở Cần Thơ"}'
```
`ml/app-ml/.env`:
```
CHROMA_PATH=./data/chroma
DATABASE_URL=mongodb+srv://.../booking-app   # dùng cho --from-mongo (hoặc MONGODB_URI); phải có tên DB ở cuối
LLM_PROVIDER=anthropic                # anthropic | openai | none
ANTHROPIC_API_KEY=...                 # hoặc OPENAI_API_KEY
# LLM_MODEL=...                       # tùy chọn
INTERNAL_API_KEY=doi-thanh-chuoi-bi-mat
```
`.env` của Next.js: `ML_SERVICE_URL=http://localhost:8000` (và `INTERNAL_API_KEY` nếu gọi `/chat/index`).
Thêm `ml/app-ml/data/` vào `.gitignore`. `LLM_PROVIDER=none` vẫn chạy được (trả lời theo mẫu, không dùng LLM).

## Gắn vào web
1. Chép `app/api/chat/route.ts` và `app/components/chat/ChatWidget.tsx`.
2. Trong `app/layout.tsx`: `import ChatWidget from "./components/chat/ChatWidget";` rồi thêm `<ChatWidget />` trong `<body>`.
3. Đồng bộ chỉ mục khi tạo/sửa tin (hoặc chạy lại `ingest`):
```ts
await fetch(`${process.env.ML_SERVICE_URL}/chat/index`, {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-internal-key": process.env.INTERNAL_API_KEY ?? "" },
  body: JSON.stringify({ listings: [{ ...listing, id: listing.id, roomTypes: [], reputation: 0.5 }] }),
}).catch(() => {});
```

## Khớp với schema thật của dự án (đã chỉnh theo `schema.prisma` bạn gửi)
- `listingType`: `rental_room | homestay | hotel`; "khách sạn" → `hotel`, "homestay" → `homestay`, "villa/resort/du lịch" → cả hai. Tin chưa có `listingType` được coi là lưu trú ngắn ngày, giống `getListings.ts`.
- `priceUnit`: `night | month` → hiển thị "đêm/tháng" (suy ra từ loại hình nếu thiếu).
- Địa điểm: dùng `province / district / ward / addressDetail`. Tên bỏ tiền tố ("Thành phố Hà Nội" → "Hà Nội", "Quận Hoàn Kiếm" → "Hoàn Kiếm"; "Phường 3" giữ nguyên) nên khách gõ "Hà Nội", "Sài Gòn" đều khớp.
- Chỉ lập chỉ mục tin `status == "approved"`; tin bị đổi sang pending/rejected sẽ bị xóa khỏi chỉ mục khi gọi `/chat/index`.
- Khách sạn/homestay: đưa `RoomType` (tên + giá) vào ngữ cảnh trả lời.
- Điểm uy tín lấy từ `ReputationScore.overallScore`.

## Lưu ý về dữ liệu của bạn
- Script seed vị trí gán **Hà Nội (Hoàn Kiếm) làm tọa độ thử** cho tin chưa có mapping. Chatbot sẽ coi các tin đó nằm ở Hà Nội, nên dữ liệu dùng để demo/đánh giá luận văn cần có địa điểm thật.
- `Listing.embedding` đã có sẵn trong DB nhưng chatbot **tự tạo embedding riêng** (vietnamese-sbert) để router, tìm kiếm và FAQ dùng chung một không gian vector. Hai thứ độc lập, không xung đột.
- Bảng `Availability` có thể dùng sau này để trả lời "còn trống ngày X không"; hiện chatbot chưa đọc nó và hướng khách xem lịch trên trang phòng.

## Cần tự chỉnh
- `chatbot/faq.json` là **nội dung mẫu**, sửa lại cho đúng chính sách thật của web (cọc, hủy, thanh toán, xác minh...). Bot chỉ trả lời chính sách dựa trên file này.
- `sample_listings.json` chỉ là dữ liệu thử (9 tin, có 1 tin `pending` để kiểm tra việc loại bỏ).

## Kiểm thử
```powershell
python -m pytest tests -q      # 34 test, không cần tải model (dùng embedder giả)
```
Các test kiểm tra đúng logic (bộ lọc, RRF, nới lỏng, cache, fallback) chứ **không** đo độ chính xác của router với model thật; việc đó cần bộ câu hỏi gán nhãn riêng.

## Hạn chế cần nêu trong luận văn
- Bộ lọc dùng luật (regex), chưa xử lý hết cách nói ("hai triệu rưỡi", "gần chợ"); có thể thêm bước trích xuất bằng LLM.
- `vietnamese-sbert` (PhoBERT) hoạt động tốt hơn khi tách từ (ví dụ `pyvi`); chưa làm.
- Phiên hội thoại lưu trong RAM: mất khi restart và không chia sẻ giữa nhiều worker (nâng cấp: lưu MongoDB/Redis).
- Bot không biết lịch trống theo ngày; chỉ hướng khách xem lịch trên trang phòng.
