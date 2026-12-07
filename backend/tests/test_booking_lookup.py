from tests.conftest import order_payload


async def test_phone_only_finds_multiple_bookings_without_revealing_private_tokens(client, trek_and_batch):
    _, batch = trek_and_batch
    first = (await client.post('/api/orders', json=order_payload(batch['id'], pax=1))).json()
    second = (await client.post('/api/orders', json=order_payload(batch['id'], pax=1))).json()
    response = await client.post('/api/orders/lookup', json={'phone': '+91 98765 43210'})
    assert response.status_code == 200
    data = response.json()
    assert len(data['matches']) == 2
    assert data['public_token'] is None
    assert first['public_token'] not in response.text and second['public_token'] not in response.text
    assert first['code'] not in response.text
    assert 'customer_email' not in response.text
    assert all(row['code_hint'].startswith('TB-***') for row in data['matches'])


async def test_optional_name_and_existing_code_lookup(client, trek_and_batch):
    _, batch = trek_and_batch
    booking = (await client.post('/api/orders', json=order_payload(batch['id'], pax=1))).json()
    assert (await client.post('/api/orders/lookup', json={'phone': '9876543210', 'name': 'rohan'})).status_code == 200
    assert (await client.post('/api/orders/lookup', json={'phone': '9876543210', 'name': '%'})).status_code == 404
    assert (await client.post('/api/orders/lookup', json={'phone': '9876543210', 'name': 'Someone else'})).status_code == 404
    result = await client.post('/api/orders/lookup', json={'phone': '9876543210', 'code': booking['code'].lower()})
    assert result.json()['public_token'] == booking['public_token']
    assert (await client.post('/api/orders/lookup', json={'phone': '9999999999', 'code': booking['code']})).status_code == 404
    assert (await client.post('/api/orders/lookup', json={'phone': '123'})).status_code == 422
