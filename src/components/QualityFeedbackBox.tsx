import { ThumbsDown, ThumbsUp, CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Button, Textarea } from './ui';
import { useAppStore } from '../store/useAppStore';
import type { QualityFeedback } from '../types';

export function QualityFeedbackBox({
  targetType,
  targetId,
  targetTitle,
  compact = false,
}: {
  targetType: QualityFeedback['targetType'];
  targetId: string;
  targetTitle: string;
  compact?: boolean;
}) {
  const session = useAppStore((state) => state.session)!;
  const qualityFeedback = useAppStore((state) => state.qualityFeedback);
  const submitQualityFeedback = useAppStore((state) => state.submitQualityFeedback);
  const existing = qualityFeedback.find(
    (item) => item.uid === session.uid && item.targetType === targetType && item.targetId === targetId,
  );
  const [rating, setRating] = useState<QualityFeedback['rating'] | ''>(existing?.rating ?? '');
  const [comment, setComment] = useState(existing?.comment ?? '');

  useEffect(() => {
    setRating(existing?.rating ?? '');
    setComment(existing?.comment ?? '');
  }, [existing?.id, targetId]);

  const save = (nextRating: QualityFeedback['rating'], nextComment = comment) => {
    setRating(nextRating);
    submitQualityFeedback({
      targetType,
      targetId,
      targetTitle,
      rating: nextRating,
      comment: nextComment,
    });
  };

  return (
    <div className={`quality-feedback ${compact ? 'is-compact' : ''}`}>
      <div className="quality-feedback-head">
        <div>
          <strong>이 AI 결과가 도움이 되었나요?</strong>
          <span>품질 콘솔에 작성자와 함께 반영됩니다.</span>
        </div>
        {existing && (
          <Badge tone={existing.rating === 'helpful' ? 'success' : 'warn'}>
            <CheckCircle2 aria-hidden /> 남긴 의견
          </Badge>
        )}
      </div>
      <div className="quality-feedback-actions">
        <button
          type="button"
          className={rating === 'helpful' ? 'feedback-btn is-active' : 'feedback-btn'}
          onClick={() => save('helpful')}
        >
          <ThumbsUp aria-hidden /> 도움됨
        </button>
        <button
          type="button"
          className={rating === 'not_helpful' ? 'feedback-btn is-active' : 'feedback-btn'}
          onClick={() => save('not_helpful')}
        >
          <ThumbsDown aria-hidden /> 아님
        </button>
      </div>
      {!compact && (
        <div className="quality-comment">
          <Textarea
            rows={2}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="어떤 점이 좋았거나 아쉬웠는지 적어 주세요. (선택)"
            aria-label="AI 결과 피드백 의견"
          />
          <Button variant="secondary" size="sm" disabled={!rating} onClick={() => save(rating || 'helpful')}>
            의견 저장
          </Button>
        </div>
      )}
      {compact && existing?.comment && <p className="quality-existing-comment">“{existing.comment}”</p>}
    </div>
  );
}
