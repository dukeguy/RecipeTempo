import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./SplashPage.module.css";

export function SplashPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => navigate("/recipes"), 2200);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <h1 className={styles.title}>RecipeTempo</h1>
        <p className={styles.tagline}>
          Cook at your own tempo — not the pace the recipe writer chose for you.
        </p>
      </div>
    </div>
  );
}
