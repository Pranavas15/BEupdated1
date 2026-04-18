import pandas as pd
from datetime import datetime, timedelta
import sys

def generate_schedule_excel(part_schedules, filename='schedule.xlsx'):
    # part_schedules = [{'partName': 'Bracket A', 'qty': 12}, ...]
    start_date = datetime.strptime('2024-04-01', '%Y-%m-%d')
    working_days = 30
    dates = []
    current = start_date
    working_day_num = 1
    while len(dates) < working_days:
        day_name = current.strftime('%A')
        if day_name != 'Thursday':
            dates.append({
                'Date': current.strftime('%d-%m-%Y'),
                'Day': day_name,
                'Working Day #': working_day_num
            })
            working_day_num += 1
        current += timedelta(days=1)
    
    df = pd.DataFrame(dates)
    
    # Add columns for each part
    for part in part_schedules:
        part_name = part['partName']
        qty = part['qty']
        df[part_name] = df['Working Day #'].apply(lambda wd: qty if wd <= qty else 0)
    
    df.to_excel(filename, index=False)
    print(f"Excel generated: {filename}")
    print(df)

if __name__ == "__main__":
    # Example
    parts = [
        {'partName': 'Bracket A', 'qty': 12},
        {'partName': 'Plate B', 'qty': 20},
        {'partName': 'Shaft C', 'qty': 1}
    ]
    generate_schedule_excel(parts)

