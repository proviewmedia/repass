// Short help for picking how many stamps or points a reward takes, shown
// beside the reward cost fields and the card's points display setting.

import { MAX_STAMPS } from "@/lib/apple-pass/layout";

export default function RewardCostHelp({ open = false }: { open?: boolean }) {
  return (
    <details className="reward-help" open={open}>
      <summary>How many should a reward take?</summary>
      <ul>
        <li>
          <strong>Stamps</strong> suit simple visit rewards, like a free coffee after a set number of visits. Many shops
          use 8 to 12 visits for a free item. Stamp cards go up to {MAX_STAMPS} so the circles stay easy to see.
        </li>
        <li>
          <strong>Points</strong> suit rewards based on what people spend, or a few rewards at different levels. Points
          can go as high as you like.
        </li>
        <li>
          Pick a goal a regular can reach in a month or two. If it takes much longer, people tend to forget the card.
        </li>
      </ul>
    </details>
  );
}
