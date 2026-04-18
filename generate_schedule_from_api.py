import requests
import json
import pandas as pd
from datetime import datetime, timedelta
from collections import defaultdict
import argparse

def generate_schedule_excel_from_api(batch_payload, filename=None):
    # Call batch API
    url = 'http://localhost:8080/api/schedules/batch'
    response = requests.post(url, json=batch_payload)
    
    if response.status_code != 200:
        print(f"API Error: {response.status_code} {response.text}")
        return
    
    schedules = response.json()
    print(f"Received {len(schedules)} schedules from API")
    
    # Group schedules by part
    part_info = defaultdict(lambda: {'qty': 0, 'dates': set()})
    for s in schedules:
        part_name = s['partName']
        part_info[part_name]['qty'] = s['totalQty']
        part_info[part_name]['dates'].add(s['targetDate'])
    
    # Common start/end
    all_dates = sorted(set(s['targetDate'] for s in schedules))
    start_date = datetime.strptime(all_dates[0], '%Y-%m-%d')
    
    # Build calendar with Thursday logic
    dates = []
    current = start_date
    working_day_num = 1
    while len(dates) < 50:  # Enough days
        date_str = current.strftime('%d-%m-%Y')
        day_name = current.strftime('%A')
        if day_name != 'Thursday':
            dates.append({
                'Date': date_str,
                'Day': day_name,
                'Working Day #': working_day_num
            })
            working_day_num += 1
        else:
            dates.append({
                'Date': date_str,
                'Day': day_name,
                'Working Day #': working_day_num - 1 if dates else 0
            })
        current += timedelta(days=1)
    
    df = pd.DataFrame(dates)
    
    # Add part columns with constant qty pattern
    part_names = sorted(part_info.keys())
    for part_name in part_names:
        qty = part_info[part_name]['qty']
        df[part_name] = df['Working Day #'].apply(lambda wd: qty if wd > 0 and wd <= qty else ('' if df.loc[df['Working Day #'] == wd, 'Day'].iloc[0] == 'Thursday' else 0))
    
    out_filename = filename or f"schedule_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    df.to_excel(out_filename, index=False)
    print(f"New Excel generated: {out_filename}")
    print(df.head(15))
    return out_filename

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument('--payload', type=str, help='JSON file with batch payload')
    parser.add_argument('--filename', type=str, help='Output filename')
    args = parser.parse_args()
    
    if args.payload:
        with open(args.payload) as f:
            payload = json.load(f)
    else:
        payload = {
            "partSchedules": [
                {"partId": 1, "qty": 12.0, "startDate": "2026-04-01", "workingDays": 30},
                {"partId": 2, "qty": 20.0, "startDate": "2026-04-01", "workingDays": 30},
                {"partId": 3, "qty": 1.0, "startDate": "2026-04-01", "workingDays": 30}
            ]
        }
    
    generate_schedule_excel_from_api(payload, args.filename)

