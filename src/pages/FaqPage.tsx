import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import styles from "./FaqPage.module.css";

// Placeholder content - edit freely. Each entry is just a question/answer
// pair; add, remove or reorder as needed.
const FAQ_ITEMS: { question: string; answer: string }[] = [
  {
    question: "Where is my recipe data stored?",
    answer:
      "Everything you add lives in your browser's own local storage on this device - there's no account and nothing is sent to a server, except when you import a recipe from a web page URL.",
  },
  {
    question: "Why did importing a recipe from a URL fail?",
    answer:
      "Some sites block automated requests for fetching their pages. RecipeTempo retries once automatically, but if the site keeps blocking it, you can add the recipe by hand instead with \"New recipe\".",
  },
  {
    question: "What's the difference between Metric and US units?",
    answer:
      "The toggle next to Ingredients converts quantities and units (g/kg/ml/l to oz/lb/fl oz/cup and back) for the common cooking measurements. Metric is the default for new recipes.",
  },
  {
    question: "How do I move or resize a step on the timeline?",
    answer:
      "Drag the grip icon in a step's header to move it, or drag the small bar along its bottom edge to resize it. Both work with touch as well as a mouse.",
  },
  {
    question: "Can I import more than one recipe at once?",
    answer:
      "Yes - \"Import Recipe(s)\" accepts either a single recipe's .json file or a full \"Export all\" file, and will add every recipe it contains.",
  },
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
            <p className={styles.answer}>{item.answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
