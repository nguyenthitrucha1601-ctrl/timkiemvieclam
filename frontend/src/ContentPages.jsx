import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  FileText,
  Search,
  LayoutGrid,
  Users,
  BarChart3,
  Compass,
  Laptop,
  Briefcase,
  Calendar,
  Clock,
  Eye,
} from "lucide-react";
import { api } from "./api";
import "./articles.css";

function ArticleCard({ article, index = 0 }) {
  return (
    <Link
      className="card article-card"
      to={`/articles/${article.id}`}
      style={{ "--article-index": index }}
    >
      <span className="article-icon"><FileText size={22} /></span>
      <span className="eyebrow">GÓC NGHỀ NGHIỆP</span>
      <h3>{article.title}</h3>
      <p>{article.excerpt}</p>
      <span className="link-arrow">Đọc tiếp <ArrowRight size={16} /></span>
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
      {data.banners.slice(0, 2).map((banner) => (
        <section className="container" key={banner.id}>
          <a className="promo-banner" href={banner.target_url}>
            <div><span className="eyebrow">THÔNG TIN NỔI BẬT</span><h2>{banner.title}</h2><p>{banner.subtitle}</p></div>
            <ArrowUpRight size={29} />
          </a>
        </section>
      ))}
      {data.articles.length > 0 && (
        <section className="container section">
          <div className="section-heading"><div><span className="eyebrow">GÓC NGHỀ NGHIỆP</span><h2>Bài viết và thông tin mới</h2></div><Link className="link-arrow" to="/articles">Xem tất cả <ArrowRight size={18} /></Link></div>
          <div className="job-grid">{data.articles.slice(0, 3).map((article, index) => <ArticleCard key={article.id} article={article} index={index} />)}</div>
        </section>
      )}
    </>
  );
}

const DEFAULT_ARTICLES = [
  {
    id: 1,
    title: "Bí quyết viết CV chuẩn ATS chinh phục nhà tuyển dụng công nghệ",
    category: "CV & Hồ sơ",
    categoryKey: "cv",
    icon: FileText,
    excerpt: "Cách trình bày CV khoa học, tối ưu từ khóa và những lưu ý quan trọng để vượt qua hệ thống ATS.",
    date: "03/11/2026",
    views: "2.450 lượt xem",
    image: "/images/article-cv.jpg",
    hasNativeBadge: true,
    body: "Trong kỷ nguyên số, hệ thống ATS ngày càng được ứng dụng rộng rãi. Để CV nổi bật, hãy sử dụng từ khóa chuyên môn chuẩn xác, định lượng kết quả công việc bằng con số cụ thể và giữ bố cục rõ ràng, súc tích.",
  },
  {
    id: 2,
    title: "10 câu hỏi phỏng vấn phổ biến và cách trả lời ấn tượng",
    category: "Phỏng vấn",
    categoryKey: "phong_van",
    icon: Users,
    excerpt: "Tổng hợp những câu hỏi thường gặp, gợi ý cách trả lời ngắn gọn, tự tin và chuyên nghiệp.",
    date: "01/11/2026",
    views: "1.890 lượt xem",
    image: "/images/article-interview.jpg",
    hasNativeBadge: true,
    body: "Hiểu rõ mục đích của từng câu hỏi phỏng vấn, áp dụng mô hình STAR để kể câu chuyện thực tế và thể hiện tinh thần học hỏi là chìa khóa giúp bạn ghi điểm tuyệt đối trong mắt nhà tuyển dụng.",
  },
  {
    id: 3,
    title: "Xu hướng tuyển dụng ngành Công nghệ Thông tin 2026",
    category: "Công nghệ",
    categoryKey: "cong_nghe",
    icon: Laptop,
    excerpt: "Những vị trí đang được săn đón, yêu cầu kỹ năng và mức lương tham khảo trong năm 2026.",
    date: "30/10/2026",
    views: "3.120 lượt xem",
    image: "/images/article-tech.jpg",
    hasNativeBadge: true,
    body: "Thị trường công nghệ năm 2026 chứng kiến sự bùng nổ của các vai trò tích hợp Trí tuệ Nhân tạo và An toàn Thông tin. Các kỹ sư có nền tảng vững chắc và khả năng thích ứng linh hoạt luôn được săn đón với mức đãi ngộ hấp dẫn.",
  },
  {
    id: 4,
    title: "Kỹ năng làm việc nhóm và giải quyết xung đột trong môi trường Agile",
    category: "Kỹ năng làm việc",
    categoryKey: "ky_nang",
    icon: BarChart3,
    excerpt: "Bí quyết giao tiếp hiệu quả, phân bổ trách nhiệm và duy trì năng lượng tích cực cho đội ngũ.",
    date: "28/10/2026",
    views: "1.740 lượt xem",
    image: "/company-media/kms-cover.jpg",
    body: "Làm việc nhóm đòi hỏi sự lắng nghe chủ động, tôn trọng sự khác biệt và tập trung vào mục tiêu chung để đưa dự án đến thành công bền vững.",
  },
  {
    id: 5,
    title: "Định hướng nghề nghiệp: Chọn chuyên sâu hay đa nhiệm trong ngành phần mềm?",
    category: "Định hướng nghề nghiệp",
    categoryKey: "dinh_huong",
    icon: Compass,
    excerpt: "Phân tích ưu nhược điểm giữa con đường Specialist và Generalist để hoạch định lộ trình phát triển.",
    date: "25/10/2026",
    views: "2.310 lượt xem",
    image: "/company-media/fpt-cover.png",
    body: "Dù chọn đi sâu vào một lĩnh vực hay mở rộng nhiều kỹ năng, việc duy trì tinh thần học hỏi suốt đời luôn là nền tảng cốt lõi của một chuyên gia công nghệ thành công.",
  },
  {
    id: 6,
    title: "Bức tranh toàn cảnh thị trường lao động số Việt Nam giai đoạn 2026 - 2030",
    category: "Thị trường lao động",
    categoryKey: "thi_truong",
    icon: Briefcase,
    excerpt: "Dự báo nhu cầu nguồn nhân lực chất lượng cao và xu hướng chuyển dịch đãi ngộ nhân tài.",
    date: "20/10/2026",
    views: "3.850 lượt xem",
    image: "/company-media/vng-cover.jpg",
    body: "Chuyển đổi số toàn diện đang tạo ra hàng triệu việc làm mới với yêu cầu cao về tư duy giải quyết vấn đề và năng lực công nghệ.",
  },
];

const CATEGORIES = [
  { key: "all", label: "Tất cả", icon: LayoutGrid },
  { key: "cv", label: "CV & Hồ sơ", icon: FileText },
  { key: "phong_van", label: "Phỏng vấn", icon: Users },
  { key: "ky_nang", label: "Kỹ năng làm việc", icon: BarChart3 },
  { key: "dinh_huong", label: "Định hướng nghề nghiệp", icon: Compass },
  { key: "cong_nghe", label: "Công nghệ", icon: Laptop },
  { key: "thi_truong", label: "Thị trường lao động", icon: Briefcase },
];

const fold = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/đ/gi, "d")
  .toLowerCase()
  .trim();

export function Articles() {
  const [items, setItems] = useState(DEFAULT_ARTICLES);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  useEffect(() => {
    api("/articles")
      .then((res) => {
        if (Array.isArray(res) && res.length) {
          setItems(
            res.map((a) => {
              const cat = String(a.category || "");
              const low = fold(cat);
              const categoryKey = low.includes("cv")
                ? "cv"
                : low.includes("phong van")
                  ? "phong_van"
                  : low.includes("cong nghe")
                    ? "cong_nghe"
                    : low.includes("ky nang")
                      ? "ky_nang"
                      : low.includes("thi truong")
                        ? "thi_truong"
                        : "dinh_huong";
              const d = a.created_at ? new Date(a.created_at) : null;
              return {
                ...a,
                categoryKey,
                date: d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("vi-VN") : a.date || "Mới đăng",
                views: typeof a.views === "number" ? `${a.views.toLocaleString("vi-VN")} lượt xem` : a.views || "0 lượt xem",
              };
            }),
          );
        }
      })
      .catch(() => {});
  }, []);

  const filtered = items.filter((article) => {
    if (activeCategory !== "all" && article.categoryKey !== activeCategory) {
      return false;
    }
    if (query.trim()) {
      const q = fold(query);
      const text = fold(`${article.title} ${article.excerpt} ${article.category || ""}`);
      if (!text.includes(q)) return false;
    }
    return true;
  });

  return (
    <main className="articles-page">
      <div className="articles-container">
        {/* 1. Hero Section */}
        <div className="articles-hero-section">
          <h1 className="articles-title">Kiến thức thực tế cho bước đi nghề nghiệp tiếp theo.</h1>
          <p className="articles-subtitle">
            Cập nhật bí quyết viết CV, kỹ năng phỏng vấn, định hướng nghề nghiệp và nhiều kinh nghiệm hữu ích từ chuyên gia.
          </p>
        </div>

        {/* 2. Search Bar */}
        <form
          className="articles-search-bar"
          onSubmit={(e) => e.preventDefault()}
        >
          <span className="articles-search-icon">
            <Search size={20} />
          </span>
          <input
            type="text"
            className="articles-search-input"
            placeholder="Tìm bài viết, chủ đề, kỹ năng..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="articles-search-btn">
            Tìm kiếm
          </button>
        </form>

        {/* 3. Category Filter Pills */}
        <div className="articles-category-pills">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                className={`articles-cat-pill ${isActive ? "active" : ""}`}
                onClick={() => setActiveCategory(cat.key)}
              >
                <Icon size={16} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* 4. Section "Bài viết mới nhất" */}
        <div className="articles-section-header">
          <div className="articles-section-title-wrap">
            <span className="articles-title-indicator" />
            <h2 className="articles-section-title">Bài viết mới nhất</h2>
          </div>
          <button
            type="button"
            className="articles-view-all"
            onClick={() => {
              setActiveCategory("all");
              setQuery("");
            }}
          >
            <span>Xem tất cả</span>
            <ArrowRight size={16} />
          </button>
        </div>

        {/* 5. Article Cards Grid */}
        <div className="articles-grid-row">
          {filtered.map((article) => {
            const CategoryIcon = article.icon || FileText;
            return (
              <Link
                key={article.id}
                to={`/articles/${article.id}`}
                className="articles-card-item"
              >
                <div className="articles-card-media">
                  <img
                    src={article.image || "/images/article-cv.jpg"}
                    alt={article.title}
                    className="articles-card-img"
                  />
                  {!article.hasNativeBadge && (
                    <span className="articles-card-badge">
                      <CategoryIcon size={13} />
                      <span>{article.category}</span>
                    </span>
                  )}
                </div>

                <div className="articles-card-body">
                  <h3 className="articles-card-title">{article.title}</h3>
                  <p className="articles-card-desc">{article.excerpt}</p>

                  <div className="articles-card-footer">
                    <span className="articles-card-meta-item">
                      <Calendar size={14} />
                      <span>{article.date}</span>
                    </span>
                    <span className="articles-card-meta-item">
                      <Eye size={14} />
                      <span>{article.views}</span>
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}

const ARTICLE_HIGHLIGHTS = {
  1: {
    readTime: "4 phút đọc",
    tipsTitle: "5 nguyên tắc vàng khi trình bày CV chuẩn ATS",
    tips: [
      "Sử dụng cấu trúc tiêu đề rõ ràng: Mục tiêu nghề nghiệp, Kinh nghiệm, Học vấn, Kỹ năng.",
      "Đưa từ khóa chuyên môn khớp với mô tả công việc (JD) vào phần kỹ năng và kinh nghiệm.",
      "Định lượng kết quả công việc bằng số liệu cụ thể (ví dụ: tăng 25% hiệu suất, giảm 30% lỗi).",
      "Ưu tiên xuất tệp PDF gọn 1–2 trang, tránh bảng biểu phức tạp hoặc chữ chèn trong ảnh.",
      "Kiểm tra lỗi chính tả và thông tin liên hệ trước khi tải lên hệ thống TRUCHA.",
    ],
  },
  2: {
    readTime: "5 phút đọc",
    tipsTitle: "Gợi ý cấu trúc trả lời ấn tượng (Mô hình STAR)",
    tips: [
      "Situation (Tình huống): Mô tả ngắn gọn bối cảnh dự án hoặc vấn đề bạn từng gặp.",
      "Task (Nhiệm vụ): Nêu rõ vai trò và trách nhiệm cá nhân của bạn trong tình huống đó.",
      "Action (Hành động): Trình bày các bước cụ thể bạn đã thực hiện để giải quyết vấn đề.",
      "Result (Kết quả): Chia sẻ kết quả đạt được kèm con số hoặc bài học rút ra.",
      "Chuẩn bị sẵn 2–3 câu hỏi ngược lại cho nhà tuyển dụng về đội ngũ và lộ trình phát triển.",
    ],
  },
  3: {
    readTime: "4 phút đọc",
    tipsTitle: "Kỹ năng được nhà tuyển dụng CNTT săn đón 2026",
    tips: [
      "Ứng dụng AI vào quy trình phát triển phần mềm, kiểm thử và phân tích dữ liệu.",
      "Kiến trúc hệ thống phân tán, Cloud (AWS/Azure) và tối ưu hiệu năng ứng dụng web.",
      "An toàn thông tin, bảo mật API và quản trị dữ liệu doanh nghiệp.",
      "Kỹ năng giao tiếp kỹ thuật, làm việc nhóm Agile/Scrum và giải quyết vấn đề độc lập.",
    ],
  },
};

export function ArticleDetail() {
  const { id } = useParams();
  const foundDefault = DEFAULT_ARTICLES.find((article) => String(article.id) === String(id));
  const [article, setArticle] = useState(foundDefault || null);
  const [error, setError] = useState("");

  useEffect(() => {
    setArticle(foundDefault || null);
    setError("");
    api(`/articles/${id}`)
      .then((res) => {
        if (res && res.title) {
          setArticle((curr) => ({ ...(curr || {}), ...res }));
        }
      })
      .catch(() => {
        if (!foundDefault) setError("Không tìm thấy bài viết.");
      });
  }, [id]);

  const extra = ARTICLE_HIGHLIGHTS[Number(id)] || {
    readTime: "3 phút đọc",
    tipsTitle: "Điểm nhấn chính trong bài viết",
    tips: [
      "Xác định rõ mục tiêu nghề nghiệp ngắn hạn và dài hạn phù hợp với năng lực.",
      "Chủ động cập nhật hồ sơ, kỹ năng thực tế và kinh nghiệm dự án trên TRUCHA.",
      "Theo dõi thường xuyên các cơ hội việc làm phù hợp từ doanh nghiệp uy tín.",
    ],
  };

  const related = DEFAULT_ARTICLES.filter((a) => String(a.id) !== String(id)).slice(0, 4);

  return (
    <main className="article-detail-page">
      <div className="ad-container">
        <div className="ad-topbar">
          <Link className="ad-back-link" to="/articles">
            <ArrowLeft size={15} />
            <span>Quay lại Góc nghề nghiệp</span>
          </Link>
          {article?.category && (
            <span className="ad-crumb-pill">{article.category}</span>
          )}
        </div>

        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}

        {article && (
          <div className="ad-grid">
            {/* Left Main Article */}
            <article className="ad-article-card">
              <div className="ad-article-head">
                <div className="ad-meta-row">
                  <span className="ad-cat-badge">
                    {article.category || "GÓC NGHỀ NGHIỆP"}
                  </span>
                  {article.date && (
                    <span className="ad-meta-item">
                      <Calendar size={14} />
                      <span>{article.date}</span>
                    </span>
                  )}
                  {article.views && (
                    <span className="ad-meta-item">
                      <Eye size={14} />
                      <span>{article.views}</span>
                    </span>
                  )}
                  <span className="ad-meta-item">
                    <Clock size={14} />
                    <span>{extra.readTime}</span>
                  </span>
                </div>

                <h1>{article.title}</h1>
                {article.excerpt && (
                  <p className="ad-lead">{article.excerpt}</p>
                )}
              </div>

              <div className="ad-cover-wrap">
                <img
                  src={article.image || "/images/article-interview.jpg"}
                  alt={article.title}
                />
              </div>

              <div className="ad-body">
                <p className="ad-paragraph">{article.body}</p>

                <div className="ad-takeaways">
                  <h2>
                    <BookOpen size={17} />
                    <span>{extra.tipsTitle}</span>
                  </h2>
                  <ul>
                    {extra.tips.map((tip) => (
                      <li key={tip}>
                        <CheckCircle2 size={16} />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="ad-article-cta">
                <div>
                  <strong>Sẵn sàng cho bước tiến tiếp theo?</strong>
                  <p>Áp dụng ngay kiến thức trên để tìm công việc phù hợp trên TRUCHA.</p>
                </div>
                <div className="ad-cta-btns">
                  <Link to="/jobs" className="ad-cta-primary">
                    <span>Tìm việc làm</span>
                    <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            </article>

            {/* Right Sidebar */}
            <aside className="ad-sidebar">
              <div className="ad-side-card">
                <h3 className="ad-side-title">Bài viết liên quan</h3>
                <div className="ad-related-list">
                  {related.map((item) => (
                    <Link
                      key={item.id}
                      to={`/articles/${item.id}`}
                      className="ad-related-item"
                    >
                      <img
                        src={item.image || "/images/article-cv.jpg"}
                        alt={item.title}
                        className="ad-related-thumb"
                      />
                      <div className="ad-related-info">
                        <span className="ad-related-cat">{item.category}</span>
                        <strong>{item.title}</strong>
                        <small>{item.date}</small>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="ad-promo-card">
                <span className="ad-promo-eyebrow">HỒ SƠ & CƠ HỘI</span>
                <h3>Cập nhật CV để tăng cơ hội trúng tuyển</h3>
                <p>
                  Tạo hoặc tải lên CV PDF/Word và ứng tuyển trực tiếp vào hàng trăm vị trí đang mở.
                </p>
                <Link to="/dashboard?tab=resumes" className="ad-promo-btn">
                  <span>Quản lý Hồ sơ & CV</span>
                  <ArrowRight size={15} />
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
