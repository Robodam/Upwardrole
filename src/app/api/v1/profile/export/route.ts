import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { jsonError } from "@/lib/errors";

export async function GET() {
  try {
    const { supabase, user } = await requireUser();

    const [
      profile,
      careerProfile,
      experiences,
      achievements,
      skills,
      education,
      certifications,
      projects,
      volunteering,
      applications,
      resumes,
      interviewSessions,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("career_profiles").select("*").eq("user_id", user.id).single(),
      supabase.from("experiences").select("*").eq("user_id", user.id),
      supabase.from("achievements").select("*").eq("user_id", user.id),
      supabase.from("skills").select("*").eq("user_id", user.id),
      supabase.from("education").select("*").eq("user_id", user.id),
      supabase.from("certifications").select("*").eq("user_id", user.id),
      supabase.from("projects").select("*").eq("user_id", user.id),
      supabase.from("volunteering").select("*").eq("user_id", user.id),
      supabase.from("applications").select("*").eq("user_id", user.id),
      supabase.from("resumes").select("*").eq("user_id", user.id),
      supabase.from("interview_sessions").select("*").eq("user_id", user.id),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      service: "UpwardRole",
      profile: profile.data,
      careerProfile: careerProfile.data,
      experiences: experiences.data ?? [],
      achievements: achievements.data ?? [],
      skills: skills.data ?? [],
      education: education.data ?? [],
      certifications: certifications.data ?? [],
      projects: projects.data ?? [],
      volunteering: volunteering.data ?? [],
      applications: applications.data ?? [],
      resumes: resumes.data ?? [],
      interviewSessions: interviewSessions.data ?? [],
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="upwardrole-data-export.json"`,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
