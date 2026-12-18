# Efficiency score

At least three visible user prompts and nonzero total weight are required. Each component starts at 100 and loses the rounded percentage of total input tokens attributed to that category, capped at 100. Long text alone costs no points. Overlaps consume one shared token allowance per prompt. A context warning alone has no penalty.

The result is the rounded weighted mean of prompt redundancy (30), repeated context (25), follow-ups (20), code and logs (15) and formatting (10). Settings lets you change relative weights. Intentional findings are excluded. Review flagged examples to decide whether to reuse prior context, share changes only or specify response preferences earlier.

Recommendation priority equals (potential tokens + 20 × occurrence count) × mean rule confidence. Useful feedback multiplies priority by 1.5. Dismissals remove matching findings. Confidence is a rule weight, not an empirically calibrated probability.

Tasks group selected messages. Follow-ups count user messages after the first. Completion rate divides completed tasks by all saved tasks. Satisfaction averages rated tasks. The two completed-task means compare tasks with at least one matched edit against those without. Overlapping tasks, complexity and selection bias can change these averages. No causal inference is supported.
