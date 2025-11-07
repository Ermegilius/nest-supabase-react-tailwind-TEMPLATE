import { Link } from "react-router-dom";
import hero from "../assets/hero.webp";
import { Footer } from "@src/components/Footer";
import { Navigation } from "@src/components/Navigation";
import { ArrowRight } from "lucide-react";

/**
 * LandingPage - refined hero and sections styling
 * - hero uses left-aligned image composition (person left, content centered)
 * - softer overlay, larger readable CTA, improved spacing
 * - dark mode handled via global CSS in index.css
 */
export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navigation />

      <section className="relative flex min-h-[640px] items-center justify-center pt-20">
        {/* background image positioned to left to mimic your screenshots */}
        <div
          className="absolute inset-0 bg-cover bg-no-repeat"
          style={{
            backgroundImage: `url(${hero})`,
            backgroundPosition: "20% center",
          }}
          role="img"
          aria-label="aria-label here"
        />

        {/* overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-gray-900/70 via-transparent to-gray-900/40" />

        <div className="relative z-10 mx-auto w-full max-w-4xl px-6 text-center">
          <h1 className="mb-4 text-4xl leading-tight font-extrabold tracking-tight text-white text-shadow-md sm:text-5xl md:text-6xl">
            Cool Hero Title Here
          </h1>
          <p className="mx-auto mb-8 max-w-2xl text-lg text-white text-shadow-sm sm:text-xl">
            Even cooler hero description that highlights key features and
            entices
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-red-500 to-blue-600 px-6 py-3 text-base font-semibold text-white shadow-lg transition-transform hover:scale-[1.02]"
            >
              Get Started
              <ArrowRight className="h-5 w-5" />
            </Link>

            <a
              href="https://github.com/Ermegilius/nest-supabase-react-tailwind-TEMPLATE"
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-2 rounded-md bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15 md:flex"
            >
              View on GitHub
            </a>
          </div>
        </div>

        {/* decorative bottom wave */}
        <div
          className="pointer-events-none absolute right-0 bottom-0 left-0"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1440 120"
            className="fill-page-bg w-full"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M0 0L60 10C120 20 240 40 360 46.7C480 53 600 47 720 43.3C840 40 960 40 1080 46.7C1200 53 1320 67 1380 73.3L1440 80V120H1380C1320 120 1200 120 1080 120C960 120 840 120 720 120C600 120 480 120 360 120C240 120 120 120 60 120H0V0Z" />
          </svg>
        </div>
      </section>

      {/* features */}
      <section className="section">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center">
            <h2 className="card-title mb-4 text-2xl sm:text-3xl">Features</h2>
            <p className="card-content mx-auto max-w-2xl text-base">
              Some description
            </p>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            <article className="card">
              <h3 className="card-title mb-2 text-lg"> Feature 1 </h3>
              <p className="card-content">
                Lorem ipsum dolor sit amet consectetur adipisicing elit.
                Dignissimos voluptates dolore rem aspernatur, reiciendis
                recusandae molestiae quasi, quis, enim a impedit eius molestias
                illum? Laborum voluptates dolores eius omnis corporis.
              </p>
            </article>

            <article className="card">
              <h3 className="card-title mb-2 text-lg">Feature 2</h3>
              <p className="card-content">
                Lorem ipsum dolor sit amet consectetur adipisicing elit.
                Mollitia quod repellendus deserunt dicta enim! Vero autem
                blanditiis magni expedita quasi consequuntur! Itaque temporibus
                eaque earum corporis explicabo atque nemo sapiente.
              </p>
            </article>

            <article className="card">
              <h3 className="card-title mb-2 text-lg">Feature 3</h3>
              <p className="card-content">
                Lorem ipsum dolor, sit amet consectetur adipisicing elit. Quidem
                architecto, et laboriosam cum quod vel libero. Ad, assumenda,
                sunt provident officia perspiciatis aut illum mollitia ratione
                tempora neque aperiam placeat?
              </p>
            </article>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
