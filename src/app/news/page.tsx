'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { MessageSquare, Newspaper } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Badge } from '@/components/ui/Badge';
import { ClubPageHero, GlassPanel, ClubButton, GlassEmptyState } from '@/components/ui/TouchlineShell';

export default function NewsPage() {
  const { careerId, resolving } = useCareerSession();
  const [articles, setArticles] = React.useState<any[]>([]);
  const [interviews, setInterviews] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    if (!careerId) return;
    setLoading(true);
    try {
      const res = await api.getNewsFeed(careerId);
      setArticles(res.articles || []);
      setInterviews(res.interviews || []);
    } finally {
      setLoading(false);
    }
  }, [careerId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleAnswer = async (interviewId: string, optionId: string) => {
    if (!careerId) return;
    await api.answerInterview(careerId, interviewId, optionId);
    load();
  };

  if (resolving || loading) {
    return (
      <div className="flex h-[55vh] items-center justify-center">
        <motion.div
          className="h-10 w-10 rounded-full border-4 border-t-transparent"
          style={{ borderColor: 'var(--club-primary)', borderTopColor: 'transparent' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ClubPageHero
        eyebrow="Media & Press Room"
        title="News & Press Conferences"
        subtitle="Event-driven football journalism and interactive managerial interviews with live morale impact"
        leading={
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--club-primary) 18%, transparent)',
              color: 'var(--club-primary)',
            }}
          >
            <Newspaper className="h-7 w-7" />
          </div>
        }
      />

      {interviews.length > 0 && (
        <GlassPanel title="Press Interviews" icon={<MessageSquare className="h-4 w-4" />}>
          <div className="space-y-3">
            {interviews.map((iv) => {
              const opts = iv.options_json ? JSON.parse(iv.options_json) : [];
              return (
                <div
                  key={iv.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-sm font-semibold">{iv.question}</h3>
                    <Badge variant={iv.status === 'pending' ? 'default' : 'outline'} className="capitalize shrink-0">
                      {iv.status}
                    </Badge>
                  </div>
                  {iv.status === 'pending' ? (
                    <div className="flex flex-wrap gap-2">
                      {opts.map((o: any) => (
                        <ClubButton key={o.id} size="sm" variant="glass" onClick={() => handleAnswer(iv.id, o.id)}>
                          {o.label}
                        </ClubButton>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      Impact: <span className="font-medium text-foreground">{iv.impact_summary}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassPanel>
      )}

      <GlassPanel title="Football News Feed" icon={<Newspaper className="h-4 w-4" />}>
        {articles.length === 0 ? (
          <GlassEmptyState
            icon={<Newspaper className="h-6 w-6" />}
            title="No news articles yet"
            description="Advance the simulation or complete matches to generate live media stories."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {articles.map((a) => (
              <div
                key={a.id}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2 hover:border-white/20 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold leading-snug">{a.headline}</h3>
                  <Badge variant="outline" className="text-[10px] border-white/15 shrink-0">
                    {a.category}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{a.body}</p>
                <div className="text-[11px] text-muted-foreground/70 font-num">{a.date}</div>
              </div>
            ))}
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
