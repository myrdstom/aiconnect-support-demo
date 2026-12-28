CREATE TYPE "public"."case_kind" AS ENUM('replacement', 'ticket');--> statement-breakpoint
CREATE TYPE "public"."product_category" AS ENUM('headphones', 'earbuds', 'portable-speakers', 'home-speakers', 'microphones', 'accessories');--> statement-breakpoint
CREATE TABLE "cases" (
	"number" text PRIMARY KEY NOT NULL,
	"kind" "case_kind" NOT NULL,
	"session_id" uuid NOT NULL,
	"order_number" text NOT NULL,
	"order_item_id" integer,
	"summary" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "replacement_names_item" CHECK ("cases"."kind" <> 'replacement' or "cases"."order_item_id" is not null)
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"sample_story" text,
	CONSTRAINT "customers_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" integer PRIMARY KEY NOT NULL,
	"order_number" text NOT NULL,
	"product_id" text NOT NULL,
	"replaced_on" date
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"number" text PRIMARY KEY NOT NULL,
	"customer_id" integer NOT NULL,
	"purchased_on" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category" "product_category" NOT NULL,
	"price_cents" integer NOT NULL,
	"warranty_months" integer NOT NULL,
	"description" text NOT NULL,
	"specs" jsonb NOT NULL,
	CONSTRAINT "products_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "cases" ADD CONSTRAINT "cases_order_number_orders_number_fk" FOREIGN KEY ("order_number") REFERENCES "public"."orders"("number") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cases" ADD CONSTRAINT "cases_order_item_id_order_items_id_fk" FOREIGN KEY ("order_item_id") REFERENCES "public"."order_items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_number_orders_number_fk" FOREIGN KEY ("order_number") REFERENCES "public"."orders"("number") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "one_case_per_request" ON "cases" USING btree ("session_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "one_replacement_per_item" ON "cases" USING btree ("session_id","order_item_id") WHERE "cases"."kind" = 'replacement';