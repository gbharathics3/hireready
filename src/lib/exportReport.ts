import type { PracticeSession } from '../types/hireready';

export function buildSessionReportMarkdown(session: PracticeSession): string {
  const lines: string[] = [];
  const dateStr = new Date(session.createdAt).toLocaleString();

  lines.push(`# HireReady Report — ${session.targetRole}`);
  lines.push(`Generated: ${dateStr}`);
  lines.push('');
  lines.push(`## 1. Resume & ATS Analysis`);
  lines.push(`- **ATS Match Score:** ${session.analysis.atsScore}%`);
  lines.push(`- **Summary:** ${session.analysis.summary}`);
  lines.push(`- **Matched Skills:** ${session.analysis.matchedSkills.join(', ') || 'None'}`);
  lines.push(`- **Missing Keywords:** ${session.analysis.missingKeywords.join(', ') || 'None'}`);
  lines.push('');
  lines.push(`### Improved Resume Bullet Points`);
  session.analysis.bulletImprovements.forEach((b, idx) => {
    lines.push(`${idx + 1}. **Before:** ${b.before}`);
    lines.push(`   **After:** ${b.after}`);
    lines.push(`   *Why it works:* ${b.rationale}`);
    lines.push('');
  });

  if (session.scorecard) {
    lines.push(`## 2. Mock Interview Readiness Scorecard`);
    lines.push(
      `- **Overall Readiness Score:** ${session.scorecard.overallScore}% (${session.scorecard.readinessLevel})`
    );
    lines.push(`- **Coach Summary:** ${session.scorecard.summary}`);
    lines.push('');

    session.questions.forEach((q, idx) => {
      const answer = session.answers.find((a) => a.questionId === q.id);
      const evaluation = session.scorecard?.evaluations.find((e) => e.questionId === q.id);
      lines.push(
        `### Q${idx + 1} (${q.category === 'technical' ? 'Technical' : 'Project/Scenario'} — ${q.focusSkill})`
      );
      lines.push(`**Question:** ${q.question}`);
      lines.push(`**Your Answer:** ${answer?.answer?.trim() || '_No answer provided_'}`);
      if (evaluation) {
        lines.push(`**Score:** ${evaluation.score}/10`);
        lines.push(`**Key Feedback:** ${evaluation.feedback}`);
        lines.push(`**Model Answer:** ${evaluation.modelAnswer}`);
      }
      lines.push('');
    });
  }

  return lines.join('\n');
}

export function buildBulletsOnlyText(session: PracticeSession): string {
  return session.analysis.bulletImprovements
    .map((b, i) => `${i + 1}. ${b.after}`)
    .join('\n');
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
