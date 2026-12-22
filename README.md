# Loan Origination System

Predicts whether a loan application will be approved or rejected, and explains why.

## Screenshots

**Overview:** key numbers and a comparison of both models.

![Overview](screenshots/01-overview.png)

**Predict:** submit an application and see the decision with its reasoning.

![Predict](screenshots/02-predict.png)

**Data Lab:** the data science pipeline, step by step.

![Data Lab](screenshots/03-data-lab.png)

## What we did

1. **Cleaned the data:** removed extra spaces, checked for missing values and dropped the `loan_id` column.
2. **Engineered features:** combined four asset columns into `Movable_assets` (bank + luxury) and `Immovable_assets` (residential + commercial).
3. **Encoded categories:** converted text values such as Graduate / Not Graduate into 1 / 0.
4. **Trained two models:** a Decision Tree and a Random Forest, on an 80/20 train/test split.
5. **Compared them:** the Decision Tree performed best, with 98.2% accuracy on unseen data.
6. **Built a web app:** a Flask app where you can enter an applicant and see the prediction, the questions the tree asked, the forest's vote and what would change the result.

## Run it

```bash
pip install -r requirements.txt
python app.py
```

Then open http://127.0.0.1:5000 (it opens automatically). On Windows you can also double-click `run.bat`.
