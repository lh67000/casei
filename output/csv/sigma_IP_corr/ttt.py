import pandas
import matplotlib.pyplot as plt

zz = pandas.read_csv('/home/Github/casei/output/csv/sigma_IP_corr/naphthalene_c10h8.csv', sep = ";")
plt.plot(zz['T'], zz['sigma'])
plt.xscale('log')
plt.savefig('naphthalene_c10h8.png', dpi=300)