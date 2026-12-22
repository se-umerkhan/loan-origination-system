# Loan Origination System

A machine learning system that predicts whether a loan application will be approved or rejected, and explains the reasoning behind each decision.

![Overview](screenshots/01-overview.png)

## Overview

I took a dataset of 4,269 past loan applications through the full data science workflow: cleaning, exploratory analysis, feature engineering, model training and evaluation. I then deployed the best model in an interactive web app where a loan officer can enter an applicant and get an instant, explainable decision.

## What I built

- **Data cleaning:** fixed inconsistent whitespace in column names and values, verified there were no missing values, and removed the non-predictive `loan_id`.
- **Exploratory analysis:** found that CIBIL credit score is the dominant factor (0.77 correlation with loan status), while education, employment type and dependents have almost no effect.
- **Feature engineering:** combined four asset columns into two meaningful features, `Movable_assets` and `Immovable_assets`.
- **Modelling:** trained and compared a Decision Tree and a Random Forest on an 80/20 split, evaluated on 854 unseen applications.
- **Explainability:** every prediction shows the exact path of questions the Decision Tree asked, how the Random Forest's 100 trees voted, and which single change would flip the decision.
- **Web app:** a Flask back end serving a custom front end with three views: Overview, Predict and Data Lab.

## Results

| Model | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|
| **Decision Tree** | **98.2%** | 98.3% | 98.9% | 98.6% |
| Random Forest | 97.3% | 97.2% | 98.5% | 97.9% |

The Decision Tree was selected as the final model: it made 15 mistakes on 854 test applications, against 23 for the Random Forest, and its decisions are easier to explain.

## Screenshots

| Predict | Data Lab |
|---|---|
| ![Predict](screenshots/02-predict.png) | ![Data Lab](screenshots/03-data-lab.png) |

## Tech stack

- **Data science:** Python, pandas, NumPy, scikit-learn, Matplotlib, Seaborn, Jupyter
- **Back end:** Flask (REST API)
- **Front end:** HTML, CSS, JavaScript, with charts and animations hand-built in SVG and no front-end frameworks

## Project structure

```
├── app.py                           # Data pipeline, model training and Flask API
├── static/
│   ├── index.html                   # App layout
│   ├── style.css                    # Styling
│   └── app.js                       # Charts, interactions and animations
├── Loan Approval Prediction.ipynb   # Exploratory analysis and model experiments
├── loan_approval_dataset.csv        # Dataset (4,269 applications)
├── screenshots/                     # README images
└── requirements.txt
```

## Dataset

[Loan Approval Prediction Dataset](https://www.kaggle.com/datasets/architsharma01/loan-approval-prediction-dataset) (Kaggle)
