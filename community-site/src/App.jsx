import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Menu, X } from "lucide-react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import logoMotionHtml from "./logo-motion-rounded.html?raw";

gsap.registerPlugin(useGSAP);

const products = [
  {
    index: "01",
    title: "开放社区",
    description: "通过公开内容与校园活动走进社区，认识同行者，开始学习 AI。",
    meta: [["参与方式", "免费加入"], ["主要内容", "内容 · 活动 · 交流"], ["适合人群", "所有新文科学生"]],
    link: "#activities",
    action: "查看社区活动",
  },
  {
    index: "02",
    title: "年度会员",
    description: "学习 AI 基础，使用 Token 额度，提前锁定活动名额，并享有训练营会员权益。",
    meta: [["会员价格", "365 元 / 年"], ["有效时间", "十二个月"], ["核心权益", "Token · 课程 · 名额"]],
    link: "#membership",
    action: "查看会员权益",
  },
  {
    index: "03",
    title: "“AI+”项目训练营",
    description: "在导师指导下完成项目，接受成果评审并取得证书。训练营单独收费。",
    meta: [["学习方式", "项目制学习"], ["完成结果", "作品 · 经历 · 证书"], ["会员权益", "免试入营 · 减免 365 元"]],
    link: "#camp",
    action: "了解训练营",
  },
];

const outcomes = [
  ["AI 基础", "建立能够持续使用的 AI 基础能力"],
  ["项目学习", "从真实问题出发，推进项目"],
  ["个人作品", "完成可以公开展示的作品"],
  ["项目经历", "记录项目过程、协作与成果"],
  ["企业连接", "接触品牌、产品与行业场景"],
  ["就业机会", "了解职业方向，接触就业机会"],
];

const activityTypes = ["Meetup", "Workshop", "黑客松", "项目展示"];

function Brand({ theme = "light", size = "default" }) {
  const source = theme === "dark" ? "/community/site/assets/aha-logo-dark.svg?v=transparent-2" : "/community/site/assets/aha-logo-light.svg?v=transparent-2";
  return (
    <span className={`brand brand--${theme} brand--${size}`}>
      <span className="brand__crop" aria-hidden="true"><img src={source} alt="" /></span>
      <span className="sr-only">Aha community</span>
    </span>
  );
}

const HeaderBrand = forwardRef(function HeaderBrand(_, forwardedRef) {
  const motionRef = useRef(null);
  const timelineRef = useRef(null);
  const motionMarkup = useMemo(() => {
    const motionDocument = new DOMParser().parseFromString(logoMotionHtml, "text/html");
    const motionStage = motionDocument.querySelector("#logo-stage");
    if (!motionStage) throw new Error("Logo motion stage is missing");
    const aClipRect = motionStage.querySelector(".a-layer clipPath rect");
    if (!aClipRect) throw new Error("A layer clip rectangle is missing");
    aClipRect.setAttribute("width", "120");
    motionStage.querySelectorAll("image").forEach((image) => {
      image.setAttribute("href", "/community/site/assets/aha-logo-light.svg?v=transparent-2");
    });
    motionStage.querySelectorAll("svg").forEach((svg) => {
      svg.setAttribute("viewBox", "680 585 1085 175");
    });
    return motionStage.innerHTML;
  }, []);

  useGSAP(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timelineRef.current = gsap.timeline({
      paused: true,
      defaults: {
        duration: reduceMotion ? 0 : 0.72,
        ease: "power3.inOut",
      },
    });

    timelineRef.current
      .to(".wordmark-layer image", {
        autoAlpha: 0,
        x: -32,
        duration: reduceMotion ? 0 : 0.36,
      }, 0)
      .to("#letter-i", {
        x: -718,
      }, 0);

    return () => {
      timelineRef.current = null;
    };
  }, { scope: motionRef });

  useImperativeHandle(forwardedRef, () => ({
    play: () => timelineRef.current?.play(),
    reverse: () => timelineRef.current?.reverse(),
  }), []);

  return (
    <span ref={motionRef} className="header-motion" aria-hidden="true" dangerouslySetInnerHTML={{ __html: motionMarkup }} />
  );
});

function ArrowLink({ href, children, inverted = false }) {
  return (
    <a className={`arrow-link${inverted ? " arrow-link--inverted" : ""}`} href={href}>
      <span>{children}</span>
      <ArrowRight size={16} strokeWidth={1.8} aria-hidden="true" />
    </a>
  );
}

export function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const featureMediaRef = useRef(null);
  const headerMotionRef = useRef(null);
  const headerCompactRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.add("page-ready");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14 });
    document.querySelectorAll("[data-reveal]").forEach((element) => observer.observe(element));
    return () => {
      document.documentElement.classList.remove("page-ready");
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    const closeWithEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeWithEscape);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", closeWithEscape);
    };
  }, [menuOpen]);

  useEffect(() => {
    let frameId = 0;

    const updateScrollMotion = () => {
      frameId = 0;
      const featureMedia = featureMediaRef.current;
      if (!featureMedia) return;

      const featureSection = featureMedia.parentElement;
      const baseWidth = featureSection.clientWidth;
      const expandedWidth = Math.max(baseWidth, window.innerWidth - 16);
      const distance = Math.min(520, window.innerHeight * 0.62);
      const progress = Math.min(Math.max(window.scrollY / distance, 0), 1);
      const currentWidth = baseWidth + (expandedWidth - baseWidth) * progress;

      featureMedia.style.width = `${currentWidth}px`;
      featureMedia.style.marginLeft = `${(baseWidth - currentWidth) / 2}px`;
      featureMedia.style.borderRadius = `${18 - progress * 10}px`;

      const shouldCompactHeader = window.scrollY > 24;
      if (shouldCompactHeader !== headerCompactRef.current) {
        headerCompactRef.current = shouldCompactHeader;
        if (shouldCompactHeader) {
          headerMotionRef.current?.play();
        } else {
          headerMotionRef.current?.reverse();
        }
      }
    };

    const requestUpdate = () => {
      if (!frameId) frameId = window.requestAnimationFrame(updateScrollMotion);
    };

    updateScrollMotion();
    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("scroll", requestUpdate);
      window.removeEventListener("resize", requestUpdate);
    };
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <main id="main">
      <header className="site-header">
        <div className="site-header__inner">
          <a className="site-header__brand" href="#main" aria-label="返回首页">
            <HeaderBrand ref={headerMotionRef} />
          </a>
          <nav className="desktop-nav" aria-label="主要导航">
            <a href="#about">关于社区</a>
            <a href="#activities">活动</a>
            <a href="#membership">年度会员</a>
            <a href="#camp">AI+ 训练营</a>
            <a href="#partners">品牌合作</a>
            <a className="nav-cta" href="#membership">加入社区<ArrowUpRight size={15} aria-hidden="true" /></a>
          </nav>
          <button className="menu-button" type="button" aria-label={menuOpen ? "关闭菜单" : "打开菜单"} aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
            {menuOpen ? <X size={29} strokeWidth={1.45} /> : <Menu size={29} strokeWidth={1.45} />}
          </button>
          <div className={`mobile-menu${menuOpen ? " mobile-menu--open" : ""}`} aria-hidden={!menuOpen}>
            <nav aria-label="移动导航">
              <a href="#about" onClick={closeMenu}>关于社区</a>
              <a href="#activities" onClick={closeMenu}>活动</a>
              <a href="#membership" onClick={closeMenu}>年度会员</a>
              <a href="#camp" onClick={closeMenu}>AI+ 训练营</a>
              <a href="#partners" onClick={closeMenu}>品牌合作</a>
            </nav>
            <a className="mobile-menu__cta" href="#membership" onClick={closeMenu}><span>加入 <Brand theme="dark" size="button" /></span><ArrowRight size={18} aria-hidden="true" /></a>
          </div>
        </div>
      </header>

      <section className="hero" id="about">
        <div className="hero__title" aria-label="从新文科出发，用 AI 完成自己的项目">
          <span className="hero__line"><span>从新文科出发，</span></span>
          <span className="hero__line"><span>用 <em>AI</em> 完成</span></span>
          <span className="hero__line"><span>自己的项目。</span></span>
        </div>
        <div className="hero__intro">
          <p><Brand size="inline" /> 是专为新文科打造的 AI 社区。</p>
          <p>在这里，从 AI 基础学起。通过校园活动与项目学习完成作品、积累项目经历，并接触企业与就业机会。</p>
        </div>
      </section>

      <section className="feature" data-reveal>
        <div className="feature__media" ref={featureMediaRef} role="img" aria-label="Aha community 活动主视觉区域">
          <img src="/community/site/assets/aha-logo-dark.svg?v=transparent-2" alt="Aha community" />
          <div className="feature__veil" aria-hidden="true" />
          <div className="feature__copy">
            <span className="feature__brandmark"><Brand theme="dark" size="feature" /><small>2026</small></span>
            <h1>从 AI 基础<br />到个人作品</h1>
            <p>学习、项目、交流与就业连接</p>
            <ArrowLink href="#path" inverted>了解社区路径</ArrowLink>
          </div>
          <span className="feature__note">主视觉图片区域</span>
        </div>
      </section>

      <section className="products section-shell" id="path" data-reveal>
        <div className="section-heading">
          <span className="eyebrow">参与路径</span>
          <h2>从一次活动开始，<br />走向自己的项目成果。</h2>
        </div>
        <div className="product-grid">
          {products.map((product) => (
            <article className="product-card" key={product.index}>
              <div>
                <span className="product-card__index">{product.index}</span>
                <h3>{product.title}</h3>
                <p>{product.description}</p>
              </div>
              <div>
                <dl>
                  {product.meta.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
                <ArrowLink href={product.link}>{product.action}</ArrowLink>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="membership section-shell" id="membership" data-reveal>
        <div className="membership__price">
          <span className="membership__brand"><Brand size="section" /><small>年度会员</small></span>
          <div className="price-line"><strong>365</strong><span>元 / 年<br />有效期十二个月</span></div>
        </div>
        <div className="membership__rights">
          <h2>加入即可获得</h2>
          <ol>
            <li><span>01</span><strong>价值 365 美元的 AI Token 额度</strong></li>
            <li><span>02</span><strong>AI 基础线上课程</strong></li>
            <li><span>03</span><strong>活动提前锁定名额权益</strong></li>
            <li><span>04</span><strong>“AI+”项目训练营免试入营资格及会员价格减免 365 元</strong></li>
          </ol>
        </div>
      </section>

      <section className="outcomes section-shell" id="camp" data-reveal>
        <div className="outcomes__heading">
          <span className="eyebrow">核心结果</span>
          <h2>从掌握 AI 基础，<br />到拥有自己的作品。</h2>
        </div>
        <div className="outcomes__list">
          {outcomes.map(([title, description]) => (
            <div className="outcome-row" key={title}><h3>{title}</h3><p>{description}</p><ArrowUpRight size={17} strokeWidth={1.6} aria-hidden="true" /></div>
          ))}
        </div>
      </section>

      <section className="activities section-shell" id="activities" data-reveal>
        <div className="section-heading section-heading--wide">
          <span className="eyebrow">校园活动</span>
          <h2>在校园里，一起学习和实践 AI。</h2>
          <p>校园分部与品牌共同举办 Meetup、Workshop 和黑客松等活动。校园分部负责承办，总部负责联系合作品牌。</p>
        </div>
        <div className="activity-types" aria-label="活动类型">
          {activityTypes.map((item, index) => <span key={item}><small>0{index + 1}</small>{item}</span>)}
        </div>
        <div className="media-grid">
          <figure className="media-panel media-panel--primary">
            <img src="/community/site/assets/aha-logo-light.svg?v=transparent-2" alt="Aha community 浅色标志" />
            <figcaption><span>活动记录</span><small>校园活动图片区域 01</small></figcaption>
          </figure>
          <figure className="media-panel media-panel--secondary">
            <img src="/community/site/assets/aha-logo-dark.svg?v=transparent-2" alt="Aha community 深色标志" />
            <figcaption><span>项目成果</span><small>项目图片区域 02</small></figcaption>
          </figure>
        </div>
      </section>

      <section className="connect section-shell" id="partners" data-reveal>
        <article id="campus">
          <span className="eyebrow">校园分部</span>
          <h2>把 <Brand size="heading" /><br />带到你的校园</h2>
          <p>共同组织 AI 活动，让校内学生与跨学科伙伴相遇，参与项目。</p>
          <ArrowLink href="#footer">了解校园共建</ArrowLink>
        </article>
        <article>
          <span className="eyebrow">品牌合作</span>
          <h2>和 <Brand size="heading" /> 一起<br />走进高校</h2>
          <p>校园活动为品牌提供接触学生、展示产品、传播内容和认识人才的机会。</p>
          <ArrowLink href="#footer">了解品牌合作</ArrowLink>
        </article>
      </section>

      <footer className="footer" id="footer">
        <div className="footer__inner">
          <div className="footer__brand"><Brand theme="dark" /><p>专为新文科打造的 AI 社区</p></div>
          <div className="footer__links">
            <div><h3>社区</h3><a href="#about">关于社区</a><a href="#activities">校园活动</a><a href="#campus">校园分部</a></div>
            <div><h3>产品</h3><a href="#membership">年度会员</a><a href="#camp">AI+ 训练营</a><a href="#activities">黑客松</a></div>
            <div><h3>合作</h3><a href="#partners">品牌合作</a><a href="#partners">活动合作</a><a href="#partners">人才连接</a></div>
          </div>
          <div className="footer__bottom"><span>© 2026 <Brand theme="dark" size="copyright" /></span><a href="#main">返回顶部 ↑</a></div>
        </div>
      </footer>
    </main>
  );
}
