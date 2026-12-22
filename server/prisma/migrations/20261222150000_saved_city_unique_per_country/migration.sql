-- DropIndex
DROP INDEX "saved_cities_user_id_city_name_key";

-- CreateIndex
CREATE UNIQUE INDEX "saved_cities_user_id_city_name_country_key" ON "saved_cities"("user_id", "city_name", "country");
