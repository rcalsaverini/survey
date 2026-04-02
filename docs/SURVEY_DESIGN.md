# SURVEY_DESIGN.md

Quantifying Probabilistic Expressions in Brazilian Portuguese

## 1. Motivation

When someone says "provavelmente" (probably), what number comes to mind? 70%? 85%? 50%? The answer varies widely between individuals, and this variation has real consequences: in medical communication, risk assessment, business forecasting, and intelligence analysis, the gap between what the speaker means and what the listener understands can lead to poor decisions.

This project adapts the tradition of quantifying words of estimative probability (WEPs) to Brazilian Portuguese. While the English-language literature on this topic is extensive, we are not aware of any equivalent large-scale survey for Portuguese, a language spoken by over 200 million people.

## 2. Related Work

### 2.1 Sherman Kent and the CIA (1964)

The foundational work in this area is Sherman Kent's "Words of Estimative Probability" (Studies in Intelligence, 1964). Kent, then head of the CIA Office of National Estimates, observed that analysts used phrases like "serious possibility" without shared numeric agreement on what they meant. A 1951 NIE stated there was a "serious possibility" of a Soviet attack on Yugoslavia; when Kent polled his colleagues, interpretations ranged from 20% to 80%. He proposed a standardized scale mapping seven verbal expressions to probability ranges (e.g., "almost certain" = 87-99%, "probable" = 63-87%). The initiative was well-received but never formally adopted.

### 2.2 Mosteller and Youtz (1990)

The most comprehensive academic treatment is Mosteller and Youtz, "Quantifying Probabilistic Expressions" (Statistical Science, 1990). They compiled data from 20 different studies covering 52 English expressions, surveying populations including students, physicians, medical workers, and science writers (n=238 for their own survey). Key findings:

- Despite variation in populations, question formats, and contexts, the average numeric interpretation for most expressions was surprisingly stable across studies.
- The word "possible" was a notable exception, with highly divergent interpretations across individuals.
- Modifiers like "very" and negation prefixes (un-, im-, in-) shift probability estimates in approximately predictable ways.
- Respondents strongly prefer round numbers (multiples of 5 and 10), a phenomenon now well-documented as "round number bias" or "heaping."

### 2.3 Mauboussin and Mauboussin (2018)

Andrew and Michael Mauboussin published "If You Say Something Is 'Likely,' How Likely Do People Think It Is?" (Harvard Business Review, 2018), accompanied by the web survey at probabilitysurvey.com. They expanded the sample to ~1,700 respondents outside the intelligence and scientific communities and tested 23 expressions. Key findings:

- Distributions for many expressions were wide. The 90% range for "likely" spanned 55% to 90%. "Real possibility" spanned 20% to 80%, making it nearly meaningless.
- Even "always" was ambiguous (90%-100% range).
- Gender differences emerged: women tended to assign higher probabilities to positive expressions.
- The authors recommend replacing verbal probability expressions with explicit percentages.

### 2.4 Other Notable Studies

- **Lichtenstein and Newman (1967)**: early empirical work on numeric interpretation of probability phrases.
- **Barclay et al. (1977)**: "Handbook for Decisions Analysis" (DoD), included a survey of NATO officers and produced a widely-reproduced visualization showing overlap between expressions like "we doubt" and "probably."
- **Budescu and Wallsten (1985, 1995)**: extensive work on the membership function approach to modeling probability word interpretation, treating each expression as a fuzzy set over [0,1].
- **Kong, Barnett, Mosteller, and Youtz (1986)**: "How medical professionals evaluate expressions of probability" (NEJM), demonstrating the problem in clinical communication.
- **Mazur and Hickam (1991)**: "Patients' interpretations of probability terms," showing that patients cluster probability terms into just two broad groups (high and low), with poor discrimination between finer gradations.
- **O'Brien (1989)**: "Words or numbers? The evaluation of probability expressions in general practice."
- **Verbal Probabilities study (Willems et al., 2020; Jenkins et al., 2019)**: "Verbal probabilities: Very likely to be somewhat more confusing than numbers," showing that even with standardized scales provided alongside text, people's interpretations diverge significantly from guidelines.

### 2.5 The Cross-Linguistic Gap

Nearly all published research on WEP quantification is in English. Portuguese presents unique challenges and opportunities:

- Some expressions are highly idiomatic ("é batata," "nem que a vaca tussa," "pode tirar o cavalinho da chuva") with no direct English equivalent.
- Brazilian Portuguese has rich regional variation: "capaz" has different valence in Rio Grande do Sul (affirmative, "quite possibly") vs. other regions.
- The epistemic modality system in Portuguese uses different grammatical structures (subjunctive mood, "será que...," "deve ser") that don't map cleanly onto English equivalents.


## 3. Survey Design

### 3.1 Expressions

28 expressions were selected to cover the full probability spectrum in Brazilian Portuguese. The selection criteria were:

1. **Naturalness**: expressions that a typical Brazilian would use in everyday conversation, not literary or overly formal language.
2. **Spectrum coverage**: roughly even distribution across the probability range from ~0% to ~100%.
3. **Register variety**: a mix of neutral/formal ("provavelmente," "é provável") and colloquial/idiomatic ("é batata," "nem a pau") to test whether register affects numeric interpretation.
4. **Ambiguity candidates**: expressions hypothesized to have high variance (e.g., "capaz," "vai que...," "acho que sim") are deliberately included.

| Expected range | Expressions                                                                                   |
|----------------|-----------------------------------------------------------------------------------------------|
| ~95-100%       | Com certeza, É batata, Pode apostar, Sem sombra de dúvida, Tá garantido                       |
| ~75-95%        | Muito provavelmente, Quase certo, Tudo indica que sim, Grandes chances                        |
| ~55-75%        | Provavelmente, É provável, Deve ser, Acho que sim, Capaz                                      |
| ~40-55%        | Vai saber, Pode ser que sim pode ser que não, Vai que...                                      |
| ~20-40%        | Acho difícil, Duvido, Sei não hein                                                            |
| ~5-20%         | Dificilmente, Duvido muito, Só um milagre                                                     |
| ~0-5%          | Impossível, Nem a pau, De jeito nenhum, Nem que a vaca tussa, Pode tirar o cavalinho da chuva |

The "expected range" column is a hypothesis, not a ground truth. Discovering where expressions actually land, and how much they overlap, is the primary goal of the survey.

### 3.2 Response Format

Each expression is presented with a slider from 0% to 100%. The respondent drags the slider to the probability they associate with the expression.

Design choices and their rationale:

- **Continuous slider (0-100 integer) vs. categorical scale**: a continuous scale captures the full distribution of interpretations, including the expected round-number heaping at multiples of 5 and 10. A categorical scale (e.g., Likert 1-7) would lose this information.
- **No default value**: the slider starts in an undefined state (respondent must interact to set a value). This avoids anchoring at a midpoint (50%) or any other default, which is a well-documented source of bias in slider-based surveys (Thomas & Kyung, 2018).
- **Single value, not a range**: Mosteller & Youtz asked for ranges; the Mauboussin survey asked for single values. We follow Mauboussin for simplicity and lower cognitive load, which matters for a 28-item survey. The distribution of single-value responses across respondents implicitly reveals the range.

### 3.3 Randomization

Expressions are shuffled per session using Fisher-Yates to mitigate two forms of ordering bias:

1. **Sequential anchoring**: a respondent who just assigned 95% to "com certeza" may calibrate subsequent expressions relative to that anchor, rather than interpreting each independently. Randomization breaks the anchoring chain. Krosnick and Alwin (1987) demonstrated primacy effects averaging ±6.5% in ordered lists, comparable to typical sampling error.

2. **Fatigue gradient**: respondents tend to give less thoughtful answers toward the end of a survey. With a fixed order, expressions at the bottom would systematically have higher variance and more default-like responses. Randomization distributes this noise uniformly across all expressions.

The shuffled order is stable within a session (does not re-shuffle on re-render) but differs across respondents.

### 3.4 Demographic Variables

All demographic fields are optional to minimize survey abandonment. They enable subgroup analysis along the following dimensions:

| Field               | Values                                                                                     | Analytical purpose                                                                              |
|---------------------|--------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|
| Age                 | < 18, 18-24, 25-34, 35-44, 45-54, 55-64, 65+                                               | Generational variation in slang interpretation                                                  |
| Gender              | Masculino, Feminino, Não-binário, Prefiro não dizer                                        | Mauboussin found gender differences in English                                                  |
| State               | 27 UFs + "Fora do Brasil"                                                                  | Regional variation (e.g., "capaz" in RS vs. SP)                                                 |
| Native speaker      | Sim, Não                                                                                   | L1 vs. L2 Portuguese interpretation                                                             |
| Education           | Fundamental through Pós-graduação                                                          | Calibration differences by education level                                                      |
| Field of work/study | Exatas/Engenharia, Saúde, Humanas, Biológicas, Negócios/Economia, Artes/Comunicação, Outra | Domain expertise effects                                                                        |
| Stats familiarity   | Nunca estudei, Vi na escola/faculdade, Uso no trabalho                                     | The strongest expected confounder: people who work with probabilities may calibrate differently |


## 4. Statistical Methodology

### 4.1 Primary Analysis: Box-and-Whisker per Expression

For each expression, the primary visualization is a box-and-whisker plot computed from the distribution of responses:

- **Median**: the central tendency of the interpretation.
- **Q1, Q3**: the interquartile range, capturing the middle 50% of interpretations.
- **Whiskers**: extend to the furthest data point within 1.5 * IQR from Q1/Q3.
- **Outliers**: points beyond the whiskers (not displayed in the default view to avoid clutter, but available in the data).

Expressions are sorted by median in the visualization, which immediately reveals the consensus ranking and identifies overlapping expressions (where the boxes of two expressions overlap, respondents cannot reliably distinguish them).

### 4.2 Secondary Analysis: Quantile Profile

For each expression, we compute decile quantiles (q10, q20, ..., q90) to provide a finer-grained picture than the box plot. This reveals asymmetries (e.g., an expression with median 70% but a long left tail down to 20%).

### 4.3 Histograms and Heaping

Histogram of responses (bins of 5 or 10 percentage points) per expression. The primary purpose is to visualize round-number heaping. Based on Mosteller & Youtz and the Mauboussin data, we expect 80%+ of responses to end in 0 or 5. This is not a bug; it is a well-documented property of human numeric estimation. We report the heaping rate as a data quality metric.

### 4.4 Subgroup Comparisons

For demographic subgroups with sufficient sample size (n >= 30), we compute separate box plots and compare medians. Key hypotheses to test:

- **Region**: "capaz" has a significantly higher median in the South (RS, SC, PR) than in the Southeast (SP, RJ, MG).
- **Stats familiarity**: respondents who "use probability at work" produce tighter IQRs (less variance) than those who "never studied" it.
- **Gender**: replication of the Mauboussin finding that women assign higher probabilities to positive expressions.

### 4.5 Non-Parametric Approach

We do not assume normality for any expression's distribution. Many expressions are expected to have strongly skewed or bimodal distributions (e.g., "capaz" may have one cluster near 30% and another near 70% depending on regional interpretation). All reported statistics are non-parametric (medians, quantiles, IQR). For subgroup comparisons, Mann-Whitney U or Kruskal-Wallis tests are appropriate.

### 4.6 Sample Size Considerations

For stable median and IQR estimates with a 28-item survey, a minimum of ~100 respondents is a reasonable target. For subgroup analysis (e.g., by state), individual cells may be sparse; we only report subgroup statistics when n >= 30. Based on the Mauboussin survey (~1,700 respondents), distributions are typically well-characterized at n >= 200.


## 5. Known Biases and Limitations

| Bias                            | Description                                                            | Mitigation                                                                                     |
|---------------------------------|------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|
| Ordering / sequential anchoring | Prior responses anchor subsequent estimates                            | Fisher-Yates shuffle per session                                                               |
| Default value anchoring         | Slider starting position biases toward that value                      | No default; slider starts undefined                                                            |
| Round number heaping            | People prefer multiples of 5 and 10                                    | Accepted and reported as a metric, not suppressed                                              |
| Self-selection                  | Survey respondents are not a random sample of the population           | Demographic collection enables post-hoc stratification; acknowledged as a limitation           |
| Context absence                 | Expressions are presented in isolation, not in sentences               | Deliberate choice to measure "dictionary" interpretation; context effects are a separate study |
| Social desirability             | Respondents may try to appear "well-calibrated"                        | Anonymous survey, no correct answers shown during the task                                     |
| Device effects                  | Slider precision may differ between mobile and desktop                 | Recorded in metadata (user-agent); tested for in analysis                                      |
| Fatigue                         | Attention drops across 28 items                                        | Randomization distributes effect; completion time tracked                                      |
| Non-representative sample       | Convenience sample, likely skewed toward younger, educated, tech-savvy | Acknowledged; demographic data enables partial correction                                      |


## 6. Comparison with probabilitysurvey.com

| Aspect                  | Mauboussin (English)        | This survey (Portuguese)                                                |
|-------------------------|-----------------------------|-------------------------------------------------------------------------|
| Language                | English                     | Brazilian Portuguese                                                    |
| Expressions             | 23                          | 28                                                                      |
| Register                | Mostly neutral/formal       | Mix of formal, colloquial, and idiomatic                                |
| Randomization           | Unknown (not documented)    | Fisher-Yates per session                                                |
| Default slider position | Unknown                     | No default (undefined state)                                            |
| Demographics            | Age, gender, native English | Age, gender, state, education, field, stats familiarity, native speaker |
| Anti-spam               | Not documented              | Cloudflare Turnstile + IP rate limiting                                 |
| Results                 | Box-and-whisker             | Box-and-whisker + quantiles + histograms + subgroup filters             |
| Open data               | Results page only           | Full anonymized dataset planned for export                              |


## 7. References

- Barclay, S. et al. (1977). *Handbook for Decisions Analysis*. Department of Defense.
- Budescu, D.V. & Wallsten, T.S. (1985). Consistency in interpretation of probabilistic phrases. *Organizational Behavior and Human Decision Processes*, 36(3), 391-405.
- Budescu, D.V. & Wallsten, T.S. (1995). Processing linguistic probabilities: General principles and empirical evidence. *Psychology of Learning and Motivation*, 32, 275-318.
- Jenkins, S.C. et al. (2019). Verbal probabilities: Very likely to be somewhat more confusing than numbers. *PLOS ONE*.
- Kent, S. (1964). Words of Estimative Probability. *Studies in Intelligence*, 8(4), 49-65.
- Kong, A., Barnett, G.O., Mosteller, F. & Youtz, C. (1986). How medical professionals evaluate expressions of probability. *New England Journal of Medicine*, 315, 740-744.
- Krosnick, J.A. & Alwin, D.F. (1987). An evaluation of a cognitive theory of response-order effects in survey measurement. *Public Opinion Quarterly*, 51(2), 201-219.
- Mauboussin, A. & Mauboussin, M.J. (2018). If You Say Something Is "Likely," How Likely Do People Think It Is? *Harvard Business Review*, July 3, 2018.
- Mazur, D.J. & Hickam, D.H. (1991). Patients' interpretations of probability terms. *Journal of General Internal Medicine*, 6, 237-240.
- Mosteller, F. & Youtz, C. (1990). Quantifying Probabilistic Expressions. *Statistical Science*, 5(1), 2-34.
- Thomas, M. & Kyung, E.J. (2018). Slider scale or text box: How response format shapes responses. *Journal of Consumer Research*, 45(6), 1274-1293.
- Tversky, A. & Kahneman, D. (1974). Judgment under uncertainty: Heuristics and biases. *Science*, 185(4157), 1124-1131.
- Van Vaerenbergh, Y. & Thomas, T.D. (2013). Response styles in survey research: A literature review. *International Journal of Public Opinion Research*, 25(2), 195-217.
