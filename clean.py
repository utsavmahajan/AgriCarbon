import pandas as pd

# Load your CSV
df = pd.read_csv("/home/utsav/Desktop/way_to_freedom/india_biophysical_engineered.csv")  # replace with your file name

COLS_TO_DROP = [
    "carbon_stock_t_ha", 
    "bdod_0_5cm_g_cm3", "bdod_5_15cm_g_cm3", "bdod_15_30cm_g_cm3", 
    "mean_ndvi", "spatial_cluster", "latitude_r", "longitude_r",
    "carbon_stock_t_ha_log"
]

# Drop columns - errors='ignore' skips any that don't exist
df_clean = df.drop(columns=COLS_TO_DROP, errors='ignore')

# Save to new CSV
df_clean.to_csv('output_clean.csv', index=False)

print(f"Dropped columns. New shape: {df_clean.shape}")