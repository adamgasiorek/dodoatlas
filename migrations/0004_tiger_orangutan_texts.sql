-- Match the texts to the ranges from 0003: the tiger map covers the whole species, the orangutan map only Borneo.
-- Each text changes only if it still has its original value, so edits made in the admin survive.
UPDATE species SET name_pl = 'Tygrys' WHERE id = 'tiger' AND name_pl = 'Tygrys bengalski';
UPDATE species SET name_en = 'Tiger' WHERE id = 'tiger' AND name_en = 'Bengal tiger';
UPDATE species SET desc_pl = 'Największy z kotów; lasy od Indii po Sumatrę i rosyjski Daleki Wschód.' WHERE id = 'tiger' AND desc_pl = 'Największy z kotów; lasy Indii i Azji Południowej.';
UPDATE species SET desc_en = 'Largest cat; forests from India to Sumatra and the Russian Far East.' WHERE id = 'tiger' AND desc_en = 'Largest cat; forests of India and South Asia.';
UPDATE species SET desc_pl = 'Nadrzewna małpa; lasy Borneo.' WHERE id = 'orangutan' AND desc_pl = 'Nadrzewna małpa; lasy Borneo i Sumatry.';
UPDATE species SET desc_en = 'Tree-dwelling ape; forests of Borneo.' WHERE id = 'orangutan' AND desc_en = 'Tree-dwelling ape; forests of Borneo and Sumatra.';
