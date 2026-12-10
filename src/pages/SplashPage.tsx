import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Logo } from "../components/Logo";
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
        <Logo size={88} className={styles.logo} />
        <h1 className={styles.title}>RecipeTempo</h1>
        <p className={styles.tagline}>Your recipes, at your pace.</p>
      </div>
    </div>
  );
}
