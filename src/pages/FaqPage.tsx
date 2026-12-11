import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import styles from "./FaqPage.module.css";

// Placeholder content - edit freely. Each entry is just a question/answer
// pair; add, remove or reorder as needed.
// Each answer is one or more paragraphs - a single-item array renders as
// one <p>, same as before; a longer answer can be split into several.
const FAQ_ITEMS: { question: string; answer: string[] }[] = [
  {
    question: "What is this all about?",
    answer: [
      "Most recipes you find are inconsistent, and honestly, a bit rubbish. Ours aim to be the opposite: full, comprehensive instructions covering every step, every piece of equipment, and exactly when to use, start or stop it. Once you've got your ingredients together, you can start cooking right away.",
      "But the real point of RecipeTempo is that you can edit any recipe to suit you - stretch or shrink any step's duration to match your own pace, and edit, expand, shrink or move any step wherever it needs to go. Every change saves instantly, so you can come back another day and find your own personalised version waiting for you.",
      "Take the time to get a new recipe's steps right for you the first time you cook it, and every time after that becomes a breeze.",
      "Have a look through the included example recipes to see what we mean, and once you've built something you're proud of, use the Share button to send it to a friend. Good luck!",
    ],
  },
  {
    question: "Where is my recipe data stored?",
    answer: [
      "Everything you add lives in your browser's own local storage on this device - there's no account and nothing is sent to a server, except when you import a recipe from a web page URL.",
    ],
  },
  {
    question: "Why did importing a recipe from a URL fail?",
    answer: [
      "Some sites block automated requests for fetching their pages. RecipeTempo retries once automatically, but if the site keeps blocking it (you should try the import button 3/4 times before giving up), you can add the recipe by hand instead with \"New recipe\".",
    ],
  },
  {
    question: "What's the difference between Metric and US units?",
    answer: [
      "The toggle next to Ingredients converts quantities and units (g/kg/ml/l to oz/lb/fl oz/cup and back) for the common cooking measurements. Metric is the default for new recipes.",
    ],
  },
  {
    question: "How do I edit the recipe steps?",
    answer: [
      "You can drag the recipe steps up and down and across to other lanes by dragging from the top-left, and you can resize from the bottom edge of the step.  You can also pause a recipe and edit inline, which is a good idea to make adjustments to fit your cooking tempo.",
    ],
  },
  {
    question: "Can I import more than one recipe at once?",
    answer: [
      "Yes - \"Import Recipe(s)\" accepts either a single recipe's .json file or a full \"Export all\" file, and will add every recipe it contains.",
    ],
  },
];

// Also placeholder content - plain tips rather than Q&A, since they read
// better as a list than forced into a question/answer shape. Edit freely.
const BEST_PRACTICE_TIPS: string[] = [
  "Include EVERTHING in the recipe - the only part you should exclude is the gathering of the ingredients.  Users should be able to gather the ingredients and start following the recipe with no further preperation.",
  "The best way to start with a new recipe is to import one from a URL and edit from there.  Copy the URL from your favourite website and click import and paste. Also, it's a lot easier to edit and create recipes with a large screen.  Mobiles will work but it's not ideal.",
  "If you create a recipe on one device and want it to appear on another device, you can export the recipe and import it on your other device.",
  "Use separate lanes for things that genuinely happen at the same time - a sauce simmering while pasta boils, for example - rather than cramming unrelated steps into one lane.",
  "Steps can overlap once they're under way - that's the whole point of lanes - but never start two steps at the exact same moment. You can only actually begin one action at a time, so stagger start times by at least a minute even when the steps run concurrently after that.",
  "Set each step's duration to how long it actually takes, not a round number - the timeline (and the live cooking mode's alerts) are only as useful as the durations behind them.",
  "Keep step titles short (\"Sear the lamb\") and put the detail - temperatures, visual cues, timing notes - in the instructions field, where there's room for it.",
  "Split a step up if it has a natural pause in the middle (e.g. \"simmer for 10 minutes\" then \"stir in the cream\"), rather than one long step that hides a gap where nothing needs doing.",
  "Some recipes won't need more than 1 lane, that's ok - getting the timings that work for you is the main point.",
];

export function FaqPage() {
  return (
    <div className={styles.page}>
      <Link to="/recipes" className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to recipes
      </Link>
      <h1 className={styles.heading}>Frequently asked questions</h1>
      <div className={styles.list}>
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className={styles.item}>
            <summary className={styles.question}>{item.question}</summary>
            {item.answer.map((paragraph, index) => (
              <p key={index} className={styles.answer}>
                {paragraph}
              </p>
            ))}
          </details>
        ))}
      </div>

      <h2 className={styles.subheading}>Recipe building: best practices</h2>
      <ul className={styles.tips}>
        {BEST_PRACTICE_TIPS.map((tip) => (
          <li key={tip} className={styles.tip}>
            {tip}
          </li>
        ))}
      </ul>
    </div>
  );
}
