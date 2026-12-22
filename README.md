<div align="center">

# Loan Origination System

**Predicts whether a loan application will be approved or rejected, and explains why.**

Machine learning on 4,269 past loan applications · Decision Tree and Random Forest · Interactive web app

![Python](https://img.shields.io/badge/Python-3.10+-ffc400?style=flat-square&logo=python&logoColor=black&labelColor=111111)
![scikit-learn](https://img.shields.io/badge/scikit--learn-ML-ffc400?style=flat-square&logo=scikitlearn&logoColor=black&labelColor=111111)
![pandas](https://img.shields.io/badge/pandas-EDA-ffc400?style=flat-square&logo=pandas&logoColor=black&labelColor=111111)
![Flask](https://img.shields.io/badge/Flask-Web%20App-ffc400?style=flat-square&logo=flask&logoColor=black&labelColor=111111)
![Accuracy](https://img.shields.io/badge/Test%20accuracy-98.2%25-ffc400?style=flat-square&labelColor=111111)

</div>

---

## Screenshots

### Overview
Key numbers and the side-by-side comparison of both models.

![Overview](screenshots/01-overview.png)

### Predict
Submit an application and watch the decision: the tree's questions, the forest's vote and what would change the result.

![Predict](screenshots/02-predict.png)

### Data Lab
The full data science pipeline replayed step by step, plus the exploratory charts.

![Data Lab](screenshots/03-data-lab.png)

---

## About

Banks receive far more loan applications than officers can review quickly. This project builds the first screening step of a loan origination system: given an applicant's details, it predicts **Approved** or **Rejected** in under a second and shows the reasoning behind the decision.

The project covers the full data science workflow, from cleaning a raw CSV to deploying the final model in a web app that a non-technical loan officer could use.

## Features

| Screen | What it does |
|---|---|
| **Overview** | Headline results and the comparison of both models: accuracy, precision, recall, F1, confusion matrices, all 854 test predictions and feature importance |
| **Predict** | Enter an applicant with sliders, or load a strong case, a weak case or a real applicant from the test set. Shows the verdict, the Decision Tree's exact path, the Random Forest's 100-tree vote and a what-if analysis |
| **Data Lab** | The 8-step pipeline (load, clean, drop id, feature engineering, encoding, split, train, evaluate) with a view of the data after each step, and the key EDA charts |

Also included:
- **Live mode:** the approval meter and the applicant's mood update while you move the sliders.
- **Model switch:** choose Decision Tree or Random Forest for all predictions.
- **Works offline:** no external libraries or CDNs on the front end.

## How it works

```
Raw CSV ─► Clean ─► Drop loan_id ─► Feature engineering ─► Label encoding ─► 80/20 split
                                                                                │
                                         Decision Tree  ◄───────────────────────┤
                                         Random Forest  ◄───────────────────────┘
                                                │
                                     Flask API (/api/overview, /api/predict)
                                                │
                                     Web app: Overview · Predict · Data Lab
```

**Feature engineering:** the four asset columns are combined into two features:
- `Movable_assets` = bank assets + luxury assets
- `Immovable_assets` = residential assets + commercial assets

## Results

Tested on 854 applications the models never saw during training (80/20 split, `random_state=42`).

| Model | Accuracy | Precision | Recall | F1 | Mistakes |
|---|---|---|---|---|---|
| **Decision Tree** | **98.2%** | 98.3% | 98.9% | 98.6% | **15 / 854** |
| Random Forest | 97.3% | 97.2% | 98.5% | 97.9% | 23 / 854 |

**Key findings**
- **CIBIL score** is by far the most important feature (83% of the Decision Tree's importance, 0.77 correlation with loan status).
- Applicants with a CIBIL score below **550** are almost always rejected.
- Education, employment type and number of dependents barely affect approval.

## Dataset

[Loan Approval Prediction Dataset](https://www.kaggle.com/datasets/architsharma01/loan-approval-prediction-dataset) by Archit Sharma on Kaggle: 4,269 applications, 13 columns, Indian context (amounts in rupees, CIBIL credit score).

| Column | Description |
|---|---|
| `no_of_dependents` | Number of dependents |
| `education` | Graduate / Not Graduate |
| `self_employed` | Yes / No |
| `income_annum` | Annual income |
| `loan_amount` | Requested loan amount |
| `loan_term` | Loan term in years |
| `cibil_score` | Credit score (300–900) |
| `residential_assets_value`, `commercial_assets_value`, `luxury_assets_value`, `bank_asset_value` | Asset values |
| `loan_status` | Approved / Rejected (target) |

## Run it locally

```bash
git clone https://github.com/<your-username>/loan-origination-system.git
cd loan-origination-system
pip install -r requirements.txt
python app.py
```

The browser opens at **http://127.0.0.1:5000**. On Windows you can also double-click `run.bat`.

To explore the analysis, open `Loan Approval Prediction.ipynb` in Jupyter and choose **Run All**.

## Project structure

```
├── app.py                           # Flask back end: data pipeline, models and API
├── static/
│   ├── index.html                   # Web app layout
│   ├── style.css                    # Black and yellow theme
│   └── app.js                       # Charts, animations and interactions
├── Loan Approval Prediction.ipynb   # EDA and model training notebook
├── loan_approval_dataset.csv        # Dataset
├── screenshots/                     # Images used in this README
├── requirements.txt
└── run.bat                          # One-click start on Windows
```

## Tech stack

Python · pandas · NumPy · scikit-learn · Matplotlib · Seaborn · Flask · HTML · CSS · JavaScript (no front-end frameworks)

## Team

Intro to Data Science project, COMSATS University Islamabad, Wah Campus.

- Sameer Khan
- Mohsin Khan
- Umer Khan
- Muhammad Shaheer Amjad
