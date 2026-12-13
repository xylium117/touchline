'use client';

import * as React from 'react';
import { MessageSquare, Newspaper } from 'lucide-react';
import { api } from '@/lib/api';
import { useCareerSession } from '@/lib/useCareer';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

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

  if (resolving || loading) return <div className="p-6 text-muted-foreground">Loading news & press...</div>;

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">News & Press Conferences</h1>
        <p className="text-muted-foreground">Event-driven media coverage and interactive managerial interviews</p>
      </div>

      {interviews.length > 0 && (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold"><MessageSquare className="h-5 w-5 text-primary" /> Press Interviews</h2>
          {interviews.map((iv) => {
            const opts = iv.options_json ? JSON.parse(iv.options_json) : [];
            return (
              <Card key={iv.id}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-base">
                    <span>{iv.question}</span>
                    <Badge variant={iv.status === 'pending' ? 'default' : 'outline'}>{iv.status}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {iv.status === 'pending' ? (
                    <div className="flex flex-wrap gap-2">
                      {opts.map((o: any) => (
                        <Button key={o.id} size="sm" variant="outline" onClick={() => handleAnswer(iv.id, o.id)}>
                          {o.label}
                        </Button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">Impact: <span className="font-medium text-foreground">{iv.impact_summary}</span></div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Newspaper className="h-5 w-5 text-primary" /> Football News</h2>
        {articles.map((a) => (
          <Card key={a.id}>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-base">{a.headline}</CardTitle>
              <Badge variant="outline">{a.category}</Badge>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="text-muted-foreground">{a.body}</p>
              <div className="text-xs text-muted-foreground">{a.date}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
