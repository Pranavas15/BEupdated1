import mysql.connector
import pandas as pd
from datetime import datetime
import argparse

def export_schedule_to_excel(host='localhost', user='root', password='', database='planner', reference_id=None, filename=None):
    conn = mysql.connector.connect(
        host=host,
        user=user,
        password=password,
        database=database
    )
    
    query = "SELECT target_date, daily_qty, part_name FROM schedules WHERE schedule_type = 'PART'"
    if reference_id:
        query += f" AND reference_id = {reference_id}"
    
    df_raw = pd.read_sql(query, conn)
    conn.close()
    
    if df_raw.empty:
        print("No schedules found")
        return
    
    # Pivot: dates as rows, parts as columns
    df_raw['target_date'] = pd.to_datetime(df_raw['target_date']).dt.strftime('%d-%m-%Y')
    
    df_pivot = df_raw.pivot(index='target_date', columns='part_name', values='daily_qty').reset_index()
    df_pivot = df_pivot.fillna(0)
    df_pivot = df_pivot.sort_values('target_date')
    
    # Add Day, Working Day #
    df_pivot['Day'] = pd.to_datetime(df_pivot['target_date'], format='%d-%m-%Y').dt.day_name()
    df_pivot['Working Day #'] = range(1, len(df_pivot) + 1)
    cols = ['target_date', 'Day', 'Working Day #'] + [col for col in df_pivot.columns if col not in ['target_date', 'Day', 'Working Day #']]
    df_pivot = df_pivot[cols]
    df_pivot = df_pivot.rename(columns={'target_date': 'Date'})
    
    out_filename = filename or f"schedule_table_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    df_pivot.to_excel(out_filename, index=False)
    print(f"Exported {len(df_pivot)} rows to {out_filename}")
    print(df_pivot.head(15))

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument('--reference-id', type=int, help='Export specific reference_id')
    parser.add_argument('--filename', type=str, help='Output filename')
    parser.add_argument('--host', default='localhost')
    parser.add_argument('--user', default='root')
    parser.add_argument('--password', default='')
    parser.add_argument('--database', default='planner')
    args = parser.parse_args()
    
    export_schedule_to_excel(
        host=args.host,
        user=args.user, 
        password=args.password,
        database=args.database,
        reference_id=args.reference_id,
        filename=args.filename
    )

