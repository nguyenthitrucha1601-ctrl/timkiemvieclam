import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, FileText } from "lucide-react";
import { api } from "./api";

function ArticleCard({ article }) {
  return (
    <Link className="card article-card" to={`/articles/${article.id}`}>
      <span className="article-icon">
        <FileText size={22} />
      </span>
      <span className="eyebrow">GÓC NGHỀ NGHIỆP</span>
      <h3>{article.title}</h3>
      <p>{article.excerpt}</p>
      <span className="link-arrow">
        Đọc tiếp <ArrowRight size={16} />
      </span>
    </Link>
  );
}

export function HomeContent() {
  const [data, setData] = useState({ banners: [], articles: [] });
  useEffect(() => {
    Promise.all([api("/banners"), api("/articles")])
      .then(([banners, articles]) => setData({ banners, articles }))
      .catch(() => {});
  }, []);
  return (
    <>
      {data.banners.slice(0, 2).map((b) => (
        <section className="container" key={b.id}>
          <a className="promo-banner" href={b.target_url}>
            <div>
              <span className="eyebrow">THÔNG TIN NỔI BẬT</span>
              <h2>{b.title}</h2>
              <p>{b.subtitle}</p>
            </div>
            <ArrowUpRight size={29} />
          </a>
        </section>
      ))}
      {data.articles.length > 0 && (
        <section className="container section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">GÓC NGHỀ NGHIỆP</span>
              <h2>Bài viết và thông tin mới</h2>
            </div>
            <Link className="link-arrow" to="/articles">
              Xem tất cả <ArrowRight size={18} />
            </Link>
          </div>
          <div className="job-grid">
            {data.articles.slice(0, 3).map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const DEFAULT_ARTICLES = [
  {
    id: 1,
    title: "Bí quyết viết CV chuẩn ATS chinh phục nhà tuyển dụng công nghệ",
    excerpt: "Cách cấu trúc các mục kỹ năng, kinh nghiệm và dự án thực tế để vượt qua vòng sàng lọc tự động.",
    body: "Trong kỷ nguyên số, hệ thống ATS ngày càng được ứng dụng rộng rãi. Để CV nổi bật, hãy sử dụng từ khóa chuyên môn chuẩn xác, định lượng kết quả công việc bằng con số cụ thể và giữ bố cục rõ ràng, súc tích.",
  },
  {
    id: 2,
    title: "Xu hướng tuyển dụng ngành Công nghệ Thông tin 2026",
    excerpt: "Nhu cầu thị trường dành cho các kỹ sư Cloud, AI Engineer, Fullstack và Cybersecurity.",
    body: "Thị trường công nghệ năm 2026 chứng kiến sự bùng nổ của các vai trò tích hợp Trí tuệ Nhân tạo và An toàn Thông tin. Các kỹ sư có nền tảng vững chắc và khả năng thích ứng linh hoạt luôn được săn đón với mức đãi ngộ hấp dẫn.",
  },
  {
    id: 3,
    title: "Kỹ năng đàm phán lương và phúc lợi hiệu quả dành cho ứng viên",
    excerpt: "Những nguyên tắc vàng giúp bạn tự tin thương lượng mức thu nhập xứng đáng với năng lực.",
    body: "Hiểu rõ giá trị bản thân trên thị trường lao động, chuẩn bị số liệu chứng minh hiệu suất và giữ thái độ hợp tác tích cực là chìa khóa để đạt được thỏa thuận đãi ngộ tối ưu nhất.",
  },
];

export function Articles() {
  const [items, setItems] = useState(DEFAULT_ARTICLES);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/articles")
      .then((res) => {
        if (Array.isArray(res) && res.length) setItems(res);
      })
      .catch(() => {});
  }, []);
  return (
    <main className="container section">
      <div className="center-heading">
        <span className="eyebrow">GÓC NGHỀ NGHIỆP</span>
        <h1>Bài viết và thông tin mới</h1>
        <p>Nội dung dành cho ứng viên và nhà tuyển dụng.</p>
      </div>
      {error && <p className="inline-error">{error}</p>}
      {items.length ? (
        <div className="job-grid">
          {items.map((a) => (
            <ArticleCard key={a.id} article={a} />
          ))}
        </div>
      ) : (
        <div className="notice-panel">Chưa có bài viết được xuất bản.</div>
      )}
    </main>
  );
}

export function ArticleDetail() {
  const { id } = useParams();
  const foundDefault = DEFAULT_ARTICLES.find((a) => String(a.id) === String(id));
  const [article, setArticle] = useState(foundDefault || null);
  const [error, setError] = useState("");
  useEffect(() => {
    api(`/articles/${id}`)
      .then((res) => {
        if (res && res.title) setArticle(res);
      })
      .catch(() => {
        if (!foundDefault) setError("Không tìm thấy bài viết.");
      });
  }, [id]);
  return (
    <main className="container section article-page">
      <Link className="back-link" to="/articles">
        ← Tất cả bài viết
      </Link>
      {error && <p className="inline-error">{error}</p>}
      {article && (
        <article className="card content-card">
          <span className="eyebrow">GÓC NGHỀ NGHIỆP</span>
          <h1>{article.title}</h1>
          <p className="article-excerpt">{article.excerpt}</p>
          <div className="prose article-body">{article.body}</div>
        </article>
      )}
    </main>
  );
}
