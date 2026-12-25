import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonError, jsonSuccess } from "@/lib/errors";

const HELP_INDEX = [
  { title: "Getting Started with UpwardRole", href: "/settings/help", category: "Help" },
  { title: "Security & Multi-Factor Authentication (MFA)", href: "/settings/security", category: "Security" },
  { title: "Billing, Plans & 30-Day Free Trial", href: "/settings/billing", category: "Billing" },
  { title: "Job Alerts & Sponsorship Preferences", href: "/settings/alerts", category: "Alerts" },
  { title: "Interview Centre & Partner Mock Interviews", href: "/interview-centre", category: "Interviews" },
  { title: "GDPR Privacy Centre & Data Export", href: "/settings/privacy", category: "Privacy" },
  { title: "UpwardRole Transparency Centre", href: "/transparency", category: "Transparency" },
  { title: "Legal Information Centre & Policies", href: "/legal", category: "Legal" },
];

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQ = (searchParams.get("q") ?? "").trim();
    const safeQ = rawQ.replace(/[%_,]/g, "").slice(0, 80);

    if (safeQ.length < 2) {
      return jsonSuccess({
        jobs: [],
        people: [],
        posts: [],
        companies: [],
        help: HELP_INDEX.slice(0, 4),
      });
    }

    const supabase = await createClient();
    const admin = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const [jobsRes, peopleRes, postsRes, companiesRes] = await Promise.all([
      supabase
        .from("job_vacancies")
        .select("id, job_title, company_name, location, work_mode")
        .eq("status", "published")
        .or(`job_title.ilike.%${safeQ}%,company_name.ilike.%${safeQ}%,location.ilike.%${safeQ}%`)
        .limit(6),
      user
        ? admin
            .from("profiles")
            .select("id, full_name, headline, industry, default_target_region")
            .eq("profile_visibility", "public")
            .or(`full_name.ilike.%${safeQ}%,headline.ilike.%${safeQ}%,industry.ilike.%${safeQ}%`)
            .limit(6)
        : Promise.resolve({ data: [] }),
      supabase
        .from("community_posts")
        .select("id, title, body, post_type")
        .eq("status", "published")
        .eq("visibility", "public")
        .or(`title.ilike.%${safeQ}%,body.ilike.%${safeQ}%`)
        .limit(5),
      supabase
        .from("company_profiles")
        .select("id, name, industry, location")
        .or(`name.ilike.%${safeQ}%,industry.ilike.%${safeQ}%`)
        .limit(5),
    ]);

    const lower = safeQ.toLowerCase();
    const help = HELP_INDEX.filter(
      (h) =>
        h.title.toLowerCase().includes(lower) ||
        h.category.toLowerCase().includes(lower)
    );

    return jsonSuccess({
      jobs: jobsRes.data ?? [],
      people: peopleRes.data ?? [],
      posts: (postsRes.data ?? []).map((p) => ({
        id: p.id,
        title: p.title || p.body.slice(0, 70),
        post_type: p.post_type,
      })),
      companies: companiesRes.data ?? [],
      help,
    });
  } catch (err) {
    return jsonError(err);
  }
}
