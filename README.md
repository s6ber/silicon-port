# Silicon Port

Static Silicon Port website with a responsive souvenir shop, cart, product filters,
discount codes and a Montonio payment API.

## Shop API

The GitHub Pages frontend cannot safely contain Montonio merchant secrets. Deploy the
`server` directory as a Node web service (for example on Render), then:

1. Copy `server/.env.example` into your host's environment settings.
2. Add your Montonio sandbox access and secret keys.
3. Set `PUBLIC_API_URL`, `STOREFRONT_URL`, and `ALLOWED_ORIGIN`.
4. Put the deployed API URL in `config.js` as `window.SILICON_PORT_API_BASE`.
5. Test a complete sandbox payment before changing `MONTONIO_ENV` to `production`.

Discount codes are stored in `server/data/discount-codes.json`. Each record supports
`percent`, `active`, `validFrom`, `validUntil`, and `minimumOrder`. The API validates
the code and recalculates all product prices, delivery, discount, and final total on
the server before creating the Montonio order.
